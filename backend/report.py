"""Numbers behind the dashboard report. Everything is recalculated for the chosen filters."""
import numpy as np
import pandas as pd
from fastapi import APIRouter, HTTPException, Request, Response

import forecast as fc
from longer import windows
from regions import places, store_forecasts

router = APIRouter(prefix="/api", tags=["FastAPI · Forecasting"])
METHODS = {"LightGBM": "Global", "Weekday mean": "Weekday mean", "Last week": "Last week"}
TARGET = 10

# How much each input reduced the error while the trees were trained.
trees = fc.bundle["models"]["Boosted trees"].booster_
gain = trees.feature_importance("gain")
importance = sorted(zip(fc.bundle["features"], (100 * gain / gain.sum()).tolist()), key=lambda x: -x[1])

series = fc.sales.index.to_frame(index=False).astype({"family": str})
series["state"] = places.state.reindex(series.store_nbr).to_numpy()
weights = np.where(fc.flags.to_numpy() == 1, 1.25, 1.0)


def day(value):
    value = pd.Timestamp(value)
    return f"{value.day} {value:%B}"


# The tested forecasts for 16, 30 and 60 days. One row per store and family, one column per test day.
tested = {16: dict(test_days=pd.DatetimeIndex(fc.replay.date.iloc[:16]), importance=importance,
                   actual=fc.replay.actual.to_numpy().reshape(-1, 16),
                   predicted={name: fc.replay[column].to_numpy().reshape(-1, 16) for name, column in METHODS.items()},
                   validation=fc.rows(fc.adaptive / "validation_methods.csv"), checked="13 June to 30 July 2017")}
for length, window in windows.items():
    average = window["decision"]["validation"]
    starts = sorted(row["start"] for row in window["decision"]["windows"])
    ends = pd.Timestamp(starts[-1]) + pd.Timedelta(days=length - 1)
    period = f"{day(starts[0])} to {day(ends)} 2017"
    tested[length] = {**window, "validation": [dict(Method=m, NWRMSLE=v) for m, v in average.items()], "checked": period}

# Only full months, so August 2017 does not look like a drop.
monthly = fc.sales.T.groupby(pd.Grouper(freq="MS")).sum().T.loc[:, :"2017-07-01"]
last_year = fc.sales.iloc[:, -364:]


def number(value):
    return None if value is None or not np.isfinite(value) else float(value)


def scores(keep, name, days):
    """WAPE, bias and NWRMSLE for the chosen rows of the final test."""
    truth, guess, weight = tested[days]["actual"][keep], tested[days]["predicted"][name][keep], weights[keep]
    total = truth.sum()
    squared = (np.log1p(guess) - np.log1p(truth)) ** 2
    return {
        "wape": number(100 * np.abs(guess - truth).sum() / total) if total else None,
        "bias": number(100 * (guess - truth).sum() / total) if total else None,
        "nwrmsle": number(np.sqrt((squared * weight[:, None]).sum() / (days * weight.sum()))),
    }


def better(ours, other):
    return number(100 * (1 - ours["nwrmsle"] / other["nwrmsle"])) if other["nwrmsle"] else None


def groups(keep, column, forecast, days):
    """Test scores and expected sales for every state, store or family in the filter."""
    rows = []
    for name in sorted(series[column][keep].unique()):
        part = keep & (series[column] == name).to_numpy()
        ours, rule = scores(part, "LightGBM", days), scores(part, "Last week", days)
        rows.append(dict(name=str(name), expected=float(forecast[part].sum()), sold=float(tested[days]["actual"][part].sum()),
                         last_year=float(last_year.to_numpy()[part].sum()), better=better(ours, rule), **ours))
    return sorted(rows, key=lambda row: -row["expected"])


@router.get("/report", summary="Scores, sales history and expected sales for the dashboard")
def report(request: Request, response: Response, state: str | None = None, store: int | None = None,
           family: str | None = None, days: fc.Length = 30):
    """Leave a filter out to include everything. The test covers the last 16, 30 or 60 days up to 15 August 2017."""
    from game.rolling import first_day, live_dates, session_owner
    where, product = np.ones(len(series), bool), np.ones(len(series), bool)
    if state is not None:
        where &= (series.state == state).to_numpy()
    in_state = where.copy()
    if store is not None:
        where &= (series.store_nbr == store).to_numpy()
    if family is not None:
        product = (series.family == family).to_numpy()
    keep = where & product
    if not keep.any():
        raise HTTPException(422, "Choose a valid state, store and family.")
    response.headers["Cache-Control"] = "private, no-store"

    start = pd.Timestamp(first_day())
    if live_dates():
        days = 16  # Only the 16-day model runs on current dates.
    if days == 16:
        owner = session_owner(request.cookies) if live_dates() and request.cookies else None
        values, last_week = store_forecasts(start, owner)
        weekday_mean = None
    else:
        future = windows[days]["future"]
        values, last_week, weekday_mean = future["LightGBM"], future["Last week"], future["Weekday mean"]
    window = tested[days]
    predicted, test_days = window["predicted"], window["test_days"]
    test = {name: scores(keep, name, days) for name in METHODS}
    truth = window["actual"][keep]
    lengths = []
    for length in tested:
        ours, last, mean = (scores(keep, name, length) for name in ("LightGBM", "Last week", "Weekday mean"))
        lengths.append(dict(days=length, **ours, better=dict(last=better(ours, last), mean=better(ours, mean))))
    daily_error = {name: [number(100 * e / t) if t else None for e, t in
                          zip(np.abs(guess[keep] - truth).sum(axis=0), truth.sum(axis=0))]
                   for name, guess in predicted.items()}
    recent = last_year.loc[keep].sum()
    weekday = recent.groupby(recent.index.weekday).mean()
    months = monthly.loc[keep].sum()
    return dict(
        series=int(keep.sum()), stores=int(series.store_nbr[keep].nunique()), target=TARGET, importance=window["importance"],
        days=days, lengths=lengths, validation=window["validation"], checked=window["checked"],
        upcoming=dict(live=live_dates(), dates=pd.date_range(start, periods=days).strftime("%Y-%m-%d").tolist(),
                      closed=(fc.closed(start) if days == 16 else np.zeros(days, bool)).tolist(), forecast=values[keep].sum(axis=0).tolist(),
                      last_week=last_week[keep].sum(axis=0).tolist(),
                      weekday_mean=None if weekday_mean is None else weekday_mean[keep].sum(axis=0).tolist()),
        test=dict(dates=test_days.strftime("%Y-%m-%d").tolist(), actual=truth.sum(axis=0).tolist(),
                  daily={name: guess[keep].sum(axis=0).tolist() for name, guess in predicted.items()},
                  error=daily_error, scores=test,
                  better={name: better(test["LightGBM"], test[name]) for name in ("Last week", "Weekday mean")}),
        history=dict(months=months.index.strftime("%Y-%m").tolist(), units=months.tolist(),
                     weekday=weekday.tolist()),
        # A breakdown ignores its own filter, so the other bars stay visible.
        states=groups(product, "state", values, days),
        families=groups(where, "family", values, days),
        by_store=groups(product & in_state, "store_nbr", values, days),
    )
