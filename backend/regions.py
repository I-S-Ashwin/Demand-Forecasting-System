"""State and city totals, added up from the store forecasts."""
from functools import lru_cache

import numpy as np
import pandas as pd
from fastapi import APIRouter, HTTPException, Request, Response

import forecast as fc
import logic as ml

router = APIRouter(prefix="/api", tags=["FastAPI · Forecasting"])
places = ml.stores.set_index("store_nbr")


def shifted_history(start):
    """Same weekday-matched history that a single store forecast uses."""
    days = pd.date_range(end=start - pd.Timedelta(days=1), periods=364)
    shift = (fc.sales.columns[-1].weekday() - days[-1].weekday()) % 7
    end = len(fc.sales.columns) - shift
    history = fc.sales.iloc[:, end - 364:end].copy()
    history.columns = days
    return history


def selected(history, flags, start):
    """The adaptive forecast for many stores at once. One row per store and family."""
    recent = ml.past_56(history, start)
    X = fc.live_features(history, flags, start)
    trees = ml.predict_models(fc.bundle["models"], X)["Boosted trees"].reshape(-1, 16)
    routes = [fc.policy["by_pattern"][ml.classify_one(row)[-1]] for row in recent]
    use_yesterday = np.array([route == "Yesterday" for route in routes])
    values = np.where(use_yesterday[:, None], recent[:, -1:], trees)
    values[:, fc.closed(start)] = 0
    last_week = recent[:, -7:][:, np.arange(16) % 7]
    return values, last_week


@lru_cache(maxsize=2)
def shared_forecast(start):
    return selected(shifted_history(start), fc.flags.to_numpy(), start)


def store_forecasts(start, owner=None):
    values, last_week = (table.copy() for table in shared_forecast(start))
    if owner:
        # Only recalculate stores where this account has reported its own numbers.
        from game.models import StockEntry
        from game.rolling import inputs
        for pair in StockEntry.objects.filter(owner=owner).values_list("store", "family").distinct():
            i = fc.sales.index.get_loc(pair)
            history, _, _ = inputs(fc.sales.iloc[[i]], owner, start)
            values[i], last_week[i] = (x[0] for x in selected(history, [fc.flags.iloc[i]], start))
    return values, last_week


def summarise(values, last_week, family=None):
    index = fc.sales.index
    keep = np.ones(len(index), bool) if family is None else index.get_level_values("family") == family
    rows = pd.DataFrame({"store": index.get_level_values("store_nbr")[keep],
                         "units": values[keep].sum(axis=1), "last_week": last_week[keep].sum(axis=1)})
    rows = rows.groupby("store").sum()
    rows["city"] = places.city.reindex(rows.index)
    rows["state"] = places.state.reindex(rows.index)

    def total(frame):
        before = frame.last_week.sum()
        return dict(units=float(frame.units.sum()), stores=[int(s) for s in frame.index],
                    change=float(100 * (frame.units.sum() / before - 1)) if before else None)

    states = []
    for state, group in rows.groupby("state"):
        cities = [dict(city=city, **total(part)) for city, part in group.groupby("city")]
        states.append(dict(state=state, **total(group), cities=sorted(cities, key=lambda c: -c["units"])))
    states.sort(key=lambda s: -s["units"])
    return dict(**total(rows), daily=values[keep].sum(axis=0).tolist(), states=states)


@router.get("/regions", summary="Total the forecast by state and city")
def regions(request: Request, response: Response, family: str | None = None, days: fc.Length = 30):
    """Leave family out for all products. Change compares the forecast with repeating last week."""
    from game.rolling import first_day, live_dates, session_owner
    if family is not None and family not in fc.families:
        raise HTTPException(422, "Choose a valid family.")
    response.headers["Cache-Control"] = "private, no-store"
    start = pd.Timestamp(first_day())
    if live_dates() or days == 16:
        days = 16
        owner = session_owner(request.cookies) if live_dates() and request.cookies else None
        values, last_week = store_forecasts(start, owner)
    else:
        from longer import windows
        values, last_week = windows[days]["future"]["LightGBM"], windows[days]["future"]["Last week"]
    dates = pd.date_range(start, periods=days)
    return dict(family=family, dates=dates.strftime("%Y-%m-%d").tolist(),
                **summarise(values, last_week, family))
