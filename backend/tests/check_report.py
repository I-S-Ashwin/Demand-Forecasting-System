"""The dashboard report must agree with the saved benchmark scores and its own filters."""
import io
import json
import os

os.environ.pop("LIVE_DATES", None)
os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"
import django
from django.conf import settings
settings.DATABASES["default"] = {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}
django.setup()
import numpy as np
import pandas as pd
from fastapi.testclient import TestClient
import forecast as fc
from main import app

client = TestClient(app)


def get(**filters):
    answer = client.get("/api/report", params={"days": 16, **filters})
    assert answer.status_code == 200, answer.text
    return answer.json()


everything = get()
saved = pd.read_csv(fc.adaptive / "benchmark_scores.csv").set_index("Method")
for name, method in {"LightGBM": "Global", "Weekday mean": "Weekday mean", "Last week": "Last week"}.items():
    scores = everything["test"]["scores"][name]
    np.testing.assert_allclose([scores["nwrmsle"], scores["wape"], scores["bias"]],
                               saved.loc[method, ["NWRMSLE", "WAPE %", "Bias %"]].astype(float))
regions = client.get("/api/regions", params={"days": 16}).json()
np.testing.assert_allclose(everything["upcoming"]["forecast"], regions["daily"])
# By default the dashboard shows the saved dataset forecast, not today's date.
dataset = fc.upcoming.groupby("date").Selected.sum()
assert everything["upcoming"]["dates"] == dataset.index.strftime("%Y-%m-%d").tolist()
assert everything["upcoming"]["dates"][0] == "2017-08-16" and everything["upcoming"]["dates"][-1] == "2017-08-31"
np.testing.assert_allclose(everything["upcoming"]["forecast"], dataset, rtol=1e-6)
store = client.post("/api/forecast", json={}).json()
assert store["iso_dates"] == everything["upcoming"]["dates"] and store["rolling"] is None and store["band"]
table = pd.read_csv(io.StringIO(client.get("/api/forecast.csv", params={"days": 16}).text))
assert len(table) == 28512 and table.store.nunique() == 54 and table.family.nunique() == 33
np.testing.assert_allclose(table.forecast.sum(), dataset.sum(), rtol=1e-6)
assert len(everything["states"]) == 16 and len(everything["families"]) == 33 and len(everything["by_store"]) == 54
for part in ("states", "families", "by_store"):
    np.testing.assert_allclose(sum(r["sold"] for r in everything[part]), sum(everything["test"]["actual"]))
np.testing.assert_allclose(sum(x for _, x in everything["importance"]), 100)

# The 30 and 60-day pages must match the saved training results and add up.
for days in (30, 60):
    longer = get(days=days)
    saved = json.loads((fc.root / f"model_files/long_forecast/decision_{days}.json").read_text())
    for name, scores in longer["test"]["scores"].items():
        np.testing.assert_allclose([scores["nwrmsle"], scores["wape"], scores["bias"]],
                                   [saved["test"][name][k] for k in ("NWRMSLE", "WAPE %", "Bias %")], rtol=1e-4, atol=1e-3)
    assert saved["chosen"] == "LightGBM"
    assert longer["upcoming"]["dates"][0] == "2017-08-16" and len(longer["upcoming"]["dates"]) == days
    assert longer["test"]["dates"][-1] == "2017-08-15" and len(longer["test"]["dates"]) == days
    truth = fc.sales.loc[:, longer["test"]["dates"][0]:].sum()
    np.testing.assert_allclose(longer["test"]["actual"], truth, rtol=1e-6)
    np.testing.assert_allclose(client.get("/api/regions", params={"days": days}).json()["daily"], longer["upcoming"]["forecast"])
    np.testing.assert_allclose(sum(s["expected"] for s in longer["states"]), sum(longer["upcoming"]["forecast"]))
    table = pd.read_csv(io.StringIO(client.get("/api/forecast.csv", params={"days": days}).text))
    assert len(table) == 1782 * days
    np.testing.assert_allclose(table.forecast.sum(), sum(longer["upcoming"]["forecast"]), rtol=1e-5)
assert client.get("/api/report", params={"days": 90}).status_code == 422

rows = fc.replay[(fc.replay.store_nbr == 1) & (fc.replay.family == "DAIRY")]
one = get(store=1, family="DAIRY")
np.testing.assert_allclose(one["test"]["actual"], rows.actual)
np.testing.assert_allclose(one["test"]["daily"]["LightGBM"], rows.Global)
assert one["test"]["dates"] == rows.date.dt.strftime("%Y-%m-%d").tolist()
np.testing.assert_allclose(sum(one["history"]["units"]), fc.sales.loc[(1, "DAIRY"), :"2017-07-31"].sum())
states = [get(state=s["name"]) for s in everything["states"]]
np.testing.assert_allclose(sum(sum(s["history"]["units"]) for s in states), sum(everything["history"]["units"]))
assert client.get("/api/report", params={"store": 1, "state": "Guayas"}).status_code == 422
assert client.get("/api/report", params={"family": "NOPE"}).status_code == 422
print("PASS report scores, filters, totals and bad input")
