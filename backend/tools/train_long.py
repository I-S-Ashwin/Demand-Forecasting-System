"""Train and test the 30-day and 60-day forecasts. Run from backend: python -m tools.train_long 30

The 16-day model never saw days 17 to 60, so each length gets its own model. We use the same
features and settings, choose the method on three earlier windows, then test it once on the
last 30 or 60 days of real sales.
"""
import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor

import logic as ml

ROOT = Path(__file__).parent.parent / "model_files"
OUT = ROOT / "long_forecast"
END = pd.Timestamp("2017-08-16")
STEP = 30
SHARE = 0.25  # a quarter of the rows, so it also trains on a laptop with little memory


def load_sales():
    folder = ROOT / "Favorita_Advanced/00_Foundation/family_csv_work"
    path = folder / "daily.csv"
    daily = pd.read_csv(path if path.exists() else folder / "daily.csv.gz", parse_dates=["date"],
                        usecols=["store_nbr", "family", "date", "units", "perishable"])
    sales = daily.pivot(index=ml.keys, columns="date", values="units").sort_index()
    flags = daily.groupby(ml.keys).perishable.first().reindex(sales.index)
    return sales, flags.to_numpy()


def truth(sales, start, days):
    return sales.loc[:, pd.date_range(start, periods=days)].to_numpy().ravel()


def training_rows(sales, flags, cutoff, days):
    """Windows that were completely finished before the cutoff, so no future sales leak in."""
    parts = []
    start = cutoff - pd.Timedelta(days=days)
    while start >= sales.columns[56]:
        X = ml.make_features(sales, flags, start)
        X["actual"] = truth(sales, start, days).astype("float32")
        parts.append(X.sample(frac=SHARE, random_state=42 + len(parts)))
        start -= pd.Timedelta(days=STEP)
    return pd.concat(parts, ignore_index=True)


def fit(sales, flags, cutoff, days, settings):
    table = training_rows(sales, flags, cutoff, days)
    target = np.log1p(table.pop("actual"))
    model = LGBMRegressor(**settings)
    model.fit(table, target, sample_weight=1 + 0.25 * table.perishable)
    return model


def forecasts(model, sales, flags, start):
    rules = ml.baseline_predictions(ml.past_56(sales, start))
    trees = np.expm1(np.maximum(model.predict(ml.make_features(sales, flags, start)), 0))
    year = ml.make_features(sales, flags, start).year_ago
    return {"LightGBM": trees, "Weekday mean": rules["Weekday mean"], "Last week": rules["Last week"],
            "Mean 28": rules["Mean 28"], "Last year": np.expm1(year.to_numpy())}


def score(actual, guess, perishable):
    weight = 1 + 0.25 * perishable
    error = np.log1p(guess) - np.log1p(actual)
    return {"NWRMSLE": float(np.sqrt(np.average(error**2, weights=weight))),
            "WAPE %": float(100 * np.abs(guess - actual).sum() / actual.sum()),
            "Bias %": float(100 * (guess - actual).sum() / actual.sum())}


def table_for(sales, start, days, methods):
    index = sales.index.repeat(days)
    frame = index.to_frame(index=False)
    frame["date"] = np.tile(pd.date_range(start, periods=days), len(sales))
    for name, values in methods.items():
        frame[name] = values.round(4)
    return frame


def main(days):
    ml.H = ml.horizon = days
    OUT.mkdir(exist_ok=True)
    sales, flags = load_sales()
    trees = joblib.load(ROOT / "family_model.joblib")["models"]["Boosted trees"]
    settings = {**trees.get_params(), "n_jobs": 4}
    perishable = np.repeat(flags, days)
    test = END - pd.Timedelta(days=days)
    checks = []
    for back in (0, 30, 60):
        start = test - pd.Timedelta(days=days + back)
        guess = forecasts(fit(sales, flags, start, days, settings), sales, flags, start)
        actual = truth(sales, start, days)
        checks += [dict(start=str(start.date()), method=m, **score(actual, g, perishable)) for m, g in guess.items()]
        print(days, "validation", start.date(), flush=True)
    average = pd.DataFrame(checks).groupby("method").NWRMSLE.mean().sort_values()
    chosen = average.index[0]
    decision = dict(days=days, chosen=chosen, validation=average.to_dict(), windows=checks, test_start=str(test.date()))
    (OUT / f"decision_{days}.json").write_text(json.dumps(decision, indent=2) + "\n")
    print(average.round(4).to_string(), "\nchosen", chosen, flush=True)

    guess = forecasts(fit(sales, flags, test, days, settings), sales, flags, test)
    actual = truth(sales, test, days)
    decision["test"] = {m: score(actual, g, perishable) for m, g in guess.items()}
    (OUT / f"decision_{days}.json").write_text(json.dumps(decision, indent=2) + "\n")
    table_for(sales, test, days, {"actual": actual, **guess}).to_csv(OUT / f"test_{days}.csv.gz", index=False)
    print(pd.DataFrame(decision["test"]).T.round(4).to_string(), flush=True)

    final = fit(sales, flags, END, days, settings)
    joblib.dump(final, OUT / f"model_{days}.joblib", compress=3)
    table_for(sales, END, days, forecasts(final, sales, flags, END)).to_csv(OUT / f"forecast_{days}.csv.gz", index=False)
    print("saved", days, flush=True)


if __name__ == "__main__":
    main(int(sys.argv[1]))
