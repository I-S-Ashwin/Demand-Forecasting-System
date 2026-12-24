"""Forecast adapter. Notebook code lives in logic.py, extracted verbatim."""

from pathlib import Path
import json
import joblib
import numpy as np
import pandas as pd
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BeforeValidator, BaseModel, Field, ConfigDict
from typing import Annotated, Literal
import logic as ml
from impact import CASES, savings

router = APIRouter(prefix="/api")
Length = Annotated[Literal[16, 30, 60], BeforeValidator(int)]
root = Path(__file__).parent
advanced = root / "model_files/Favorita_Advanced"
foundation = advanced / "00_Foundation/family_csv_work"
adaptive = advanced / "03_Adaptive_Selection"
inventory = advanced / "04_Inventory_Planning"
key = ml.keys
bundle = joblib.load(root / "model_files/family_model.joblib")
policy = json.loads((adaptive / "decision.json").read_text())
future = pd.Timestamp(bundle["origin"])
assert future == pd.Timestamp("2017-08-16") and bundle["horizon"] == 16
# The Docker build prepares exactly the same pivot once to reduce startup RAM.
cache = root / ".sales-cache.joblib"
if cache.exists():
    sales, flags = joblib.load(cache)
else:
    daily = pd.read_csv(
        foundation / ("daily.csv" if (foundation / "daily.csv").exists() else "daily.csv.gz"),
        usecols=key + ["date", "units", "perishable"],
        parse_dates=["date"],
        dtype={
            "store_nbr": "int16",
            "family": "category",
            "perishable": "int8",
            "units": "float64",
        },
    )
    sales = daily.pivot(index=key, columns="date", values="units").sort_index()
    flags = daily.groupby(key, observed=True).perishable.first().reindex(sales.index)
    del daily
ml.sales = sales
assert sales.shape == (1782, 1688) and sales.columns[-1] == future - pd.Timedelta(
    days=1
)


def read_window(name):
    frame = pd.read_csv(
        adaptive / (name + ".csv"),
        parse_dates=["date", "origin"],
        dtype={"store_nbr": "int16", "family": "string", "perishable": "int8"},
    )
    assert len(frame) == 28512 and not frame.duplicated(key + ["date"]).any()
    return frame.sort_values(key + ["date"])


ml.calibration = read_window("calibration")
replay = read_window("benchmark")
upcoming = read_window("forecast")
ranges = pd.read_csv(
    foundation / "store_family_forecast.csv", parse_dates=["date"]
).sort_values(key + ["date"])
families = sorted(sales.index.get_level_values("family").unique().tolist())


def rows(path):
    return json.loads(pd.read_csv(path).to_json(orient="records"))


@router.get("/catalog")
def catalog():
    return dict(
        stores=ml.stores.to_dict("records"),
        families=families,
        policy=policy,
        scores=rows(adaptive / "benchmark_scores.csv"),
        validation=rows(adaptive / "validation_methods.csv"),
        impact=rows(inventory / "inventory_backtest.csv"),
        costs=dict(cases=CASES, savings=savings(rows(inventory / "inventory_backtest.csv"))),
        patterns=rows(adaptive / "pattern_policy.csv"),
        importance=dict(
            zip(
                bundle["features"],
                bundle["models"]["Boosted trees"].feature_importances_.tolist(),
            )
        ),
    )


class Scenario(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    store: int = Field(1, ge=1, le=54)
    family: str = "DAIRY"
    mode: Literal["Replay", "Sandbox"] = "Sandbox"
    change: float = Field(0, ge=-100, le=200)
    lead: int = Field(7, ge=1, le=15)
    review: int = Field(7, ge=1, le=15)
    cover: float = Field(7, ge=0, le=60)
    percentile: float = Field(0.9, ge=0, lt=1)
    method: Literal["Selected", "Last week", "Weekday mean"] = "Selected"
    archive: bool = False
    recent: list[float] | None = Field(None, min_length=56, max_length=56)


def live_features(history, flags, start):
    """Build model inputs, treating 2-31 January as December.

    The training windows link early January with New Year's Day, when stores are
    closed, so the trees forecast almost no sales on normal January weekends.
    """
    X = ml.make_features(history, flags, start)
    days = pd.date_range(start, periods=16)
    january = np.tile((days.month == 1) & (days.day > 1), len(history))
    X.loc[january, "month"] = 12
    return X


def closed(start):
    """Which of the 16 days are 25 December. No store sold anything on it from 2013 to 2016."""
    days = pd.date_range(start, periods=16)
    return np.asarray((days.month == 12) & (days.day == 25))


def live(one, flag, start=future):
    X = live_features(one, [flag], start)
    assert list(X) == bundle["features"]
    trained = ml.predict_models(bundle["models"], X)
    rules = ml.baseline_predictions(ml.past_56(one, start))
    year = ml.history_before(one, start, 364)
    # Only what the app shows, plus the two methods the saved policy can choose.
    # Notebooks 04, 06, 08 and 10 hold the full comparison.
    return {
        "Boosted trees": trained["Boosted trees"],
        "Yesterday": rules["Yesterday"],
        "Last week": rules["Last week"],
        "Weekday mean": rules["Weekday mean"],
        "Ridge": trained["Ridge"],
        "ARIMA": ml.difference_forecast(year, 1)[0],
        "SARIMA": ml.difference_forecast(year, 7)[0],
    }


@router.post("/forecast")
def predict(q: Scenario, request: Request, response: Response):
    """Forecast 16 to 31 August 2017, the 16 days after the dataset ends. With LIVE_DATES=1 it starts tomorrow in Ecuador and uses this session's sales and stock."""
    from game.rolling import live_dates, session_owner
    response.headers["Cache-Control"] = "private, no-store"
    owner = session_owner(request.cookies) if live_dates() and request.cookies and not q.archive and q.mode!="Replay" else None
    output = forecast(q,owner)
    if owner:
        from game.accuracy import save_snapshot
        save_snapshot(owner,q,output)
    return output


@router.get("/forecast.csv", summary="Download the full dataset forecast")
def download_all(days: Length = 30):
    """Daily forecasts from 16 August 2017 for all 54 stores and 33 families. 60 days gives 106,920 rows."""
    names = {"store_nbr": "store", "Last week": "last_week", "Weekday mean": "weekday_mean"}
    if days == 16:
        table = upcoming.rename(columns={"Selected": "forecast", **names})
    else:
        table = pd.read_csv(root / f"model_files/long_forecast/forecast_{days}.csv.gz", parse_dates=["date"])
        table = table.rename(columns={"LightGBM": "forecast", **names})
    places = ml.stores.rename(columns=names)[["store", "city", "state"]]
    table = table.merge(places, on="store", validate="many_to_one").sort_values(["store", "family", "date"])
    table = table[["date", "store", "city", "state", "family", "forecast", "last_week", "weekday_mean"]]
    return Response(table.to_csv(index=False, date_format="%Y-%m-%d", float_format="%.3f"), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="favorita-forecast-{days}-days.csv"'})


@router.get("/accuracy",tags=["FastAPI · Forecasting"])
def accuracy(request: Request,response: Response,store:int=1,family:str="DAIRY",lead:int=1):
    """First saved adaptive forecast for each day, compared with sales at a fixed lead.
    WAPE (%) and NWRMSLE use reported days in the last 30 completed Ecuador dates."""
    from game.rolling import session_owner
    from game.accuracy import report
    if (store,family) not in sales.index or not 1<=lead<=16:
        raise HTTPException(422,"Choose a valid store, family and lead of 1–16 days.")
    response.headers["Cache-Control"]="private, no-store"
    return report(session_owner(request.cookies),store,family,lead)


def forecast(q: Scenario, owner=None):
    pair = (q.store, q.family)
    if pair not in sales.index or q.lead + q.review > 16:
        raise HTTPException(
            422, "Choose a valid family and keep lead plus review within 16 days."
        )
    historic = q.mode == "Replay"
    if historic and (q.change or q.recent is not None):
        raise HTTPException(422, "Historical inputs are locked.")
    start = future - pd.Timedelta(days=16 if historic else 0)
    i = sales.index.get_loc(pair)
    sl = slice(16 * i, 16 * (i + 1))
    frame = (replay if historic else upcoming).iloc[sl].copy()
    assert tuple(frame.iloc[0][key]) == pair
    one = sales.iloc[[i]].loc[:, sales.columns < start].copy()
    from game.rolling import live_dates
    rolling = live_dates() and not historic and not q.archive
    info = last = None
    if rolling:
        from game.rolling import tomorrow, inputs
        start = pd.Timestamp(tomorrow())
        one,info,last = inputs(one,owner,start)
        frame["date"] = pd.date_range(start,periods=16)
    if q.recent is not None:
        if min(q.recent) < 0 or max(q.recent) > 1e8:
            raise HTTPException(422, "Sales must be between 0 and 100 million.")
        one.iloc[0, -56:] = q.recent
    one.iloc[0, -7:] *= 1 + q.change / 100
    history = one.iloc[0, -56:].to_numpy()
    count, adi, cv, pattern = ml.classify_one(history)
    route = policy["by_pattern"][pattern]
    if historic:
        models = {
            k: frame[k].to_numpy()
            for k in ["Selected", "Last week", "Weekday mean", "actual"]
        }
        route = frame.used_method.iloc[0]
    else:
        models = live(one, flags.iloc[i], start)
        models = {"Selected": np.where(closed(start), 0, models[route]), **{k: models[k] for k in ["Last week", "Weekday mean", "Ridge", "ARIMA", "SARIMA"]}}
        for name in ["Selected", "Last week", "Weekday mean"]:
            frame[name] = models[name]
        frame["pattern"] = pattern
    # Reuse the calibrated quantiles and cover convention. Only this series is editable.
    plan = (
        ml.stock_plan(frame, q.method, q.lead, q.review, q.cover, q.percentile)
        .iloc[0]
        .to_dict()
    )
    # The notebook uses frame.origin only to read archived starting stock.
    # Keep its calibration intact and replace that estimate with current inputs.
    if rolling or q.change or q.recent is not None:
        plan["on_hand"] = float(last.balance) if last else history[-28:].mean() * q.cover
        plan["suggested_units"] = max(plan["target_stock"] - plan["on_hand"], 0)
        plan["below_reorder_point"] = plan["on_hand"] < plan["reorder_point"]
    plan = {k: v.item() if isinstance(v, np.generic) else v for k, v in plan.items()}
    band = (
        None
        if rolling or historic or q.change or q.recent is not None
        else ranges.iloc[sl][["lower", "upper"]].values.tolist()
    )
    return dict(
        rolling=info,
        iso_dates=frame.date.dt.strftime("%Y-%m-%d").tolist(),
        pattern=pattern,
        count=int(count),
        adi=None if np.isnan(adi) else adi,
        cv=None if np.isnan(cv) else cv,
        route=route,
        history=history.tolist(),
        plan=plan,
        band=band,
        dates=frame.date.dt.strftime("%d %b").tolist(),
        series={k: v.tolist() for k, v in models.items()},
    )
