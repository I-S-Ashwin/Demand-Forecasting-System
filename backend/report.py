"""Numbers behind the dashboard report. Everything is recalculated for the chosen filters."""
import numpy as np
import pandas as pd
from fastapi import APIRouter, HTTPException, Request, Response

import forecast as fc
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

# One row per store and family, one column per test day.
test_days = pd.DatetimeIndex(fc.replay.date.iloc[:16])
actual = fc.replay.actual.to_numpy().reshape(-1, 16)
predicted = {name: fc.replay[column].to_numpy().reshape(-1, 16) for name, column in METHODS.items()}

# Only full months, so August 2017 does not look like a drop.
monthly = fc.sales.T.groupby(pd.Grouper(freq="MS")).sum().T.loc[:, :"2017-07-01"]
last_year = fc.sales.iloc[:, -364:]


def number(value):
    return None if value is None or not np.isfinite(value) else float(value)


def scores(keep, name):
    """WAPE, bias and NWRMSLE for the chosen rows of the final test."""
    truth, guess, weight = actual[keep], predicted[name][keep], weights[keep]
    total = truth.sum()
    squared = (np.log1p(guess) - np.log1p(truth)) ** 2
    return {
        "wape": number(100 * np.abs(guess - truth).sum() / total) if total else None,
        "bias": number(100 * (guess - truth).sum() / total) if total else None,
        "nwrmsle": number(np.sqrt((squared * weight[:, None]).sum() / (16 * weight.sum()))),
    }


def better(ours, other):
    return number(100 * (1 - ours["nwrmsle"] / other["nwrmsle"])) if other["nwrmsle"] else None


def groups(keep, column, forecast):
    """Test scores and expected sales for every state, store or family in the filter."""
    rows = []
    for name in sorted(series[column][keep].unique()):
        part = keep & (series[column] == name).to_numpy()
        ours, rule = scores(part, "LightGBM"), scores(part, "Last week")
        rows.append(dict(name=str(name), expected=float(forecast[part].sum()), sold=float(actual[part].sum()),
                         last_year=float(last_year.to_numpy()[part].sum()), better=better(ours, rule), **ours))
    return sorted(rows, key=lambda row: -row["expected"])


@router.get("/report", summary="Scores, sales history and expected sales for the dashboard")
def report(request: Request, response: Response, state: str | None = None, store: int | None = None,
           family: str | None = None):
    """Leave a filter out to include everything. Test scores cover 31 July to 15 August 2017."""
    from game.rolling import session_owner, tomorrow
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

    start = pd.Timestamp(tomorrow())
    owner = session_owner(request.cookies) if request.cookies else None
    values, last_week = store_forecasts(start, owner)
    test = {name: scores(keep, name) for name in METHODS}
    truth = actual[keep]
    daily_error = {name: [number(100 * e / t) if t else None for e, t in
                          zip(np.abs(guess[keep] - truth).sum(axis=0), truth.sum(axis=0))]
                   for name, guess in predicted.items()}
    recent = last_year.loc[keep].sum()
    weekday = recent.groupby(recent.index.weekday).mean()
    months = monthly.loc[keep].sum()
    return dict(
        series=int(keep.sum()), stores=int(series.store_nbr[keep].nunique()), target=TARGET, importance=importance,
        upcoming=dict(dates=pd.date_range(start, periods=16).strftime("%Y-%m-%d").tolist(),
                      closed=fc.closed(start).tolist(), forecast=values[keep].sum(axis=0).tolist(),
                      last_week=last_week[keep].sum(axis=0).tolist()),
        test=dict(dates=test_days.strftime("%Y-%m-%d").tolist(), actual=truth.sum(axis=0).tolist(),
                  daily={name: guess[keep].sum(axis=0).tolist() for name, guess in predicted.items()},
                  error=daily_error, scores=test,
                  better={name: better(test["LightGBM"], test[name]) for name in ("Last week", "Weekday mean")}),
        history=dict(months=months.index.strftime("%Y-%m").tolist(), units=months.tolist(),
                     weekday=weekday.tolist()),
        # A breakdown ignores its own filter, so the other bars stay visible.
        states=groups(product, "state", values),
        families=groups(where, "family", values),
        by_store=groups(product & in_state, "store_nbr", values),
    )
