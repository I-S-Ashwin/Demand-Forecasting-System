"""The dashboard report must agree with the saved benchmark scores and its own filters."""
import os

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
    answer = client.get("/api/report", params=filters)
    assert answer.status_code == 200, answer.text
    return answer.json()


everything = get()
saved = pd.read_csv(fc.adaptive / "benchmark_scores.csv").set_index("Method")
for name, method in {"LightGBM": "Global", "Weekday mean": "Weekday mean", "Last week": "Last week"}.items():
    scores = everything["test"]["scores"][name]
    np.testing.assert_allclose([scores["nwrmsle"], scores["wape"], scores["bias"]],
                               saved.loc[method, ["NWRMSLE", "WAPE %", "Bias %"]].astype(float))
regions = client.get("/api/regions").json()
np.testing.assert_allclose(everything["upcoming"]["forecast"], regions["daily"])
assert len(everything["states"]) == 16 and len(everything["families"]) == 33 and len(everything["by_store"]) == 54
for part in ("states", "families", "by_store"):
    np.testing.assert_allclose(sum(r["sold"] for r in everything[part]), sum(everything["test"]["actual"]))
np.testing.assert_allclose(sum(x for _, x in everything["importance"]), 100)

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
