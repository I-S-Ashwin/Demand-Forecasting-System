"""Build a file for Kaggle's "Store Sales - Time Series Forecasting" competition.

Download test.csv from the competition page yourself, then run

    python -m tools.kaggle_file C:/path/to/test.csv

It only matches our saved 16-31 August 2017 forecast to Kaggle's ids. Nothing is uploaded.
"""
import sys
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parents[1]
FORECAST = HERE / "model_files/Favorita_Advanced/03_Adaptive_Selection/forecast.csv"


def build(test, column="Global"):
    ours = pd.read_csv(FORECAST, parse_dates=["date"], usecols=["date", "store_nbr", "family", column])
    joined = test[["id", "date", "store_nbr", "family"]].merge(
        ours, on=["date", "store_nbr", "family"], how="left", validate="one_to_one")
    missing = int(joined[column].isna().sum())
    if missing or len(joined) != len(ours):
        raise SystemExit(f"Rows do not line up: {len(joined):,} in test.csv, {len(ours):,} forecasts, {missing:,} unmatched.")
    return joined[["id", column]].rename(columns={column: "sales"})


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    path = Path(sys.argv[1])
    output = path.with_name("favorita_submission.csv")
    result = build(pd.read_csv(path, parse_dates=["date"]))
    result.to_csv(output, index=False)
    print(f"Saved {len(result):,} rows to {output}")
