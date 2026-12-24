"""Forecasts for 30 and 60 days, made and tested by tools/train_long.py."""
import json

import joblib
import numpy as np
import pandas as pd

import forecast as fc

folder = fc.root / "model_files/long_forecast"
LENGTHS = (30, 60)
METHODS = ("LightGBM", "Weekday mean", "Last week")
order = fc.sales.index.to_frame(index=False).astype({"family": str})


def tables(name, days, columns):
    """One table per column. Rows are stores and families, columns are days."""
    frame = pd.read_csv(folder / f"{name}_{days}.csv.gz", parse_dates=["date"], usecols=["store_nbr", "family", "date", *columns])
    first = frame.iloc[::days].reset_index(drop=True)
    assert len(frame) == len(order) * days
    assert (first.store_nbr.to_numpy() == order.store_nbr.to_numpy()).all() and (first.family == order.family).all()
    return pd.DatetimeIndex(frame.date.iloc[:days]), {c: frame[c].to_numpy().reshape(-1, days) for c in columns}


def load(days):
    decision = json.loads((folder / f"decision_{days}.json").read_text())
    test_days, test = tables("test", days, ["actual", *METHODS])
    dates, future = tables("forecast", days, METHODS)
    booster = joblib.load(folder / f"model_{days}.joblib").booster_
    gain = booster.feature_importance("gain")
    return dict(decision=decision, dates=dates, future=future, test_days=test_days, actual=test.pop("actual"), predicted=test,
                importance=sorted(zip(fc.bundle["features"], (100 * gain / gain.sum()).tolist()), key=lambda x: -x[1]))


windows = {days: load(days) for days in LENGTHS}
