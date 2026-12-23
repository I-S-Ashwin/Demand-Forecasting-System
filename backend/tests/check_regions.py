"""State and city totals must equal the store forecasts they are built from."""
import os
from datetime import date
from unittest.mock import patch

os.environ["LIVE_DATES"]="1"
os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"
import django
from django.conf import settings
settings.DATABASES["default"] = {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}
django.setup()
from django.core.management import call_command
from django.contrib.auth.models import User
import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

call_command("migrate", verbosity=0)
from game.models import Player
from game.intake import apply
import forecast as fc
import regions
from main import app

client = TestClient(app)
with patch("game.rolling.tomorrow", return_value=date(2025, 1, 2)):
    dairy = client.get("/api/regions", params={"family": "DAIRY"}).json()
    single = [sum(fc.forecast(fc.Scenario(store=s, family="DAIRY"))["series"]["Selected"]) for s in range(1, 55)]
    np.testing.assert_allclose(dairy["units"], sum(single), rtol=1e-6)
    for state in dairy["states"]:
        np.testing.assert_allclose(state["units"], sum(single[s - 1] for s in state["stores"]), rtol=1e-6)
        np.testing.assert_allclose(state["units"], sum(c["units"] for c in state["cities"]))
    np.testing.assert_allclose(sum(dairy["daily"]), dairy["units"])
    everything = client.get("/api/regions").json()
    parts = [regions.summarise(*regions.store_forecasts(pd.Timestamp("2025-01-02")), f)["units"] for f in fc.families]
    np.testing.assert_allclose(everything["units"], sum(parts))
    assert sorted(s for state in everything["states"] for s in state["stores"]) == list(range(1, 55))
    assert client.get("/api/regions", params={"family": "NOPE"}).status_code == 422

    owner = Player.objects.create(user=User.objects.create_user(username="north"))
    rows = [dict(event_id="a", occurred_at="2024-12-30T12:00:00Z", store=1, family="DAIRY", action="count", quantity=9000),
            dict(event_id="b", occurred_at="2025-01-01T12:00:00Z", store=1, family="DAIRY", action="sale", quantity=4000)]
    assert apply(owner, rows, "pos").status_code == 200
    start = pd.Timestamp("2025-01-02")
    mine = regions.store_forecasts(start, owner)[0]
    i = fc.sales.index.get_loc((1, "DAIRY"))
    np.testing.assert_allclose(mine[i], fc.forecast(fc.Scenario(), owner)["series"]["Selected"], rtol=1e-6)
    assert not np.allclose(mine[i], regions.store_forecasts(start)[0][i])
# Normal January days must not look like New Year's Day, when stores are closed.
start = pd.Timestamp("2026-12-24")
values, last_week = regions.store_forecasts(start)
ratio = values.sum(axis=0) / last_week.sum(axis=0)
days = pd.date_range(start, periods=16)
assert (ratio[(days.month == 1) & (days.day > 1)] > 0.6).all(), ratio.round(2)
# Stores close on 25 December. The other days must keep their forecast.
christmas = (days.month == 12) & (days.day == 25)
assert (values[:, christmas] == 0).all() and (values[:, ~christmas].sum(axis=0) > 0).all()
with patch.object(fc, "closed", return_value=np.zeros(16, bool)):
    usual, _ = regions.selected(regions.shifted_history(start), fc.flags.to_numpy(), start)
    with patch("game.rolling.tomorrow", return_value=start.date()):
        open_store = fc.forecast(fc.Scenario())
np.testing.assert_array_equal(values[:, ~christmas], usual[:, ~christmas])
with patch("game.rolling.tomorrow", return_value=start.date()):
    store = fc.forecast(fc.Scenario())
np.testing.assert_allclose(store["series"]["Selected"], values[fc.sales.index.get_loc((1, "DAIRY"))], rtol=1e-6)
assert store["plan"]["suggested_units"] < open_store["plan"]["suggested_units"]
assert store["series"]["Last week"] == open_store["series"]["Last week"]
assert not fc.closed(pd.Timestamp("2026-12-26")).any() and not fc.closed(fc.future).any()
print("PASS state and city totals, account sales, bad input, 25 December and January forecasts")
