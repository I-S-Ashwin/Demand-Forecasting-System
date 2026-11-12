"""Test two ideas against the current LightGBM model.

1. Can we remove the low bias (quantile loss, or one scaling factor)?
2. Do promotions help?

The choice is made on the three validation windows (13 June, 29 June, 15 July):
bias within 1%, then the lowest WAPE. That rule picked quantile 0.55 before the
benchmark window (31 July) was scored. The other models are scored there too, for
information only. Expect several minutes per window.

    python experiments/bias_and_promotions.py 2017-06-13
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor

HERE = Path(__file__).resolve().parent
WORK = HERE.parent / "model_files/Favorita_Advanced/00_Foundation/family_csv_work"
OUT = HERE / "results"
BLOCK = pd.Timedelta(days=16)
settings = json.loads((WORK / "settings.json").read_text())


def promo_share():
    """Share of items on promotion in the OTHER stores, by day and family.

    The training file only lists items that sold, so a store's own promotion
    count partly gives away its own sales. Leaving the store out avoids that.
    """
    daily = pd.read_csv(WORK / "daily.csv", parse_dates=["date"],
                        usecols=["date", "store_nbr", "family", "known", "promoted"])
    total = daily.groupby(["date", "family"])[["known", "promoted"]].transform("sum")
    known = total.known - daily.known
    daily["others"] = ((total.promoted - daily.promoted) / known.where(known > 0)).fillna(0)
    daily["own_count"] = np.log1p(daily.promoted)
    daily = daily.set_index(["date", "store_nbr", "family"]).sort_index()
    return {c: daily[c].unstack("date").sort_index().astype("float32") for c in ["others", "own_count"]}


def read_block(start, promo):
    block = pd.read_csv(WORK / f"block_{start.date()}.csv", dtype="float32")
    days = pd.date_range(start, periods=16)
    for name, table in promo.items():
        block[name] = table[days].to_numpy().ravel()
    return block


def fit_predict(train, test, columns, **extra):
    model = LGBMRegressor(learning_rate=0.08, min_child_samples=100, random_state=42, n_jobs=3,
                          deterministic=True, force_col_wise=True, verbosity=-1,
                          n_estimators=settings["trees"], num_leaves=settings["leaves"], **extra)
    model.fit(train[columns], np.log1p(train.actual), sample_weight=1 + 0.25 * train.perishable)
    return np.expm1(np.maximum(model.predict(test[columns]), 0))


if __name__ == "__main__":
    start = pd.Timestamp(sys.argv[1])
    origins = pd.read_csv(WORK / "origins.csv", parse_dates=["origin"]).origin
    promo = promo_share()
    train = pd.concat([read_block(s, promo) for s in origins if s + BLOCK <= start], ignore_index=True)
    test = read_block(start, promo)
    base = [c for c in train if c not in ("actual", "others", "own_count")]
    out = test[["actual", "perishable"]].copy()
    out["Current"] = fit_predict(train, test, base)
    for q in (0.50, 0.55, 0.60):
        out[f"Quantile {q:.2f}"] = fit_predict(train, test, base, objective="quantile", alpha=q)
    out["Promo share"] = fit_predict(train, test, base + ["others"])
    out["Own promo count (leaky)"] = fit_predict(train, test, base + ["own_count"])
    out["Weekday mean"] = np.expm1(test.same_mean)
    out["Last week"] = np.expm1(test.same_last)
    OUT.mkdir(exist_ok=True)
    out.to_csv(OUT / f"{start.date()}.csv.gz", index=False)
    print(start.date(), len(train), "training rows done")
