"""Score the experiment files and check what a less biased forecast does to stock."""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import forecast as fc
import logic as ml
from impact import savings

RESULTS = HERE / "results"
WINDOWS = ["2017-06-13", "2017-06-29", "2017-07-15"]


def score(frame, name):
    y, p = frame.actual, frame[name]
    error = np.log1p(p) - np.log1p(y)
    return {"NWRMSLE": np.sqrt(np.average(error ** 2, weights=1 + 0.25 * frame.perishable)),
            "WAPE %": 100 * (p - y).abs().sum() / y.sum(), "Bias %": 100 * (p - y).sum() / y.sum()}


def table(frame):
    names = [c for c in frame if c not in ("actual", "perishable")]
    return pd.DataFrame({n: score(frame, n) for n in names}).T


valid = {w: pd.read_csv(RESULTS / f"{w}.csv.gz") for w in WINDOWS}
for w, frame in valid.items():
    # One scaling factor, learned from the other two windows
    others = pd.concat([f for k, f in valid.items() if k != w])
    frame["Scaled"] = frame.Current * others.actual.sum() / others.Current.sum()
validation = table(pd.concat(valid.values()))
benchmark = table(pd.read_csv(RESULTS / "2017-07-31.csv.gz"))
validation.round(4).to_csv(RESULTS / "validation_summary.csv")
benchmark.round(4).to_csv(RESULTS / "benchmark_summary.csv")
print(validation.round(4), benchmark.round(4), sep="\n\n")

# Repeat the 7-day lead, 7-day review stock simulation with the 0.55 forecast.
ml.calibration["Quantile 0.55"] = valid["2017-07-15"]["Quantile 0.55"].to_numpy()
fc.replay["Quantile 0.55"] = pd.read_csv(RESULTS / "2017-07-31.csv.gz")["Quantile 0.55"].to_numpy()
np.testing.assert_allclose(ml.calibration.actual, valid["2017-07-15"].actual, rtol=1e-5)
rows = []
for method in ["Last week", "Weekday mean", "Selected", "Quantile 0.55"]:
    for percentile in (0, 0.8, 0.9):
        plan = ml.stock_plan(fc.replay, method, percentile=percentile)
        rows.append({"Method": method, "Percentile": percentile, **ml.simulate(fc.replay, plan, 7, 7)})
stock = pd.DataFrame(rows)
stock.round(4).to_csv(RESULTS / "stock_summary.csv", index=False)
print(stock.round(2).to_string())
print(pd.DataFrame(savings(rows, method="Quantile 0.55")).round(1).to_string())
