"""Run daily jobs with a controlled trading calendar in a disposable database."""
import os
import math
from datetime import date,datetime,timezone
from unittest.mock import patch

os.environ["LIVE_DATES"]="1"
os.environ["DJANGO_SETTINGS_MODULE"]="config.settings"
import django
from django.conf import settings
settings.DATABASES["default"]={"ENGINE":"django.db.backends.sqlite3","NAME":":memory:"}
django.setup()
from django.core.management import call_command
from django.contrib.auth.models import User
from game.models import Player,DailyForecast,StockEntry
from game.accuracy import save_due,save_snapshot,metrics,report
from game.intake import apply
from forecast import Scenario,forecast

call_command("migrate",verbosity=0)
owner=Player.objects.create(user=User.objects.create_user(username="daily"))
other=Player.objects.create(user=User.objects.create_user(username="second"))
q=Scenario()
def post(id,stamp,qty,action="sale"):
    row=dict(event_id=id,occurred_at=stamp,store=1,family="DAIRY",action=action,quantity=qty)
    assert apply(owner,[row],"pos").status_code==200

def compare(lead=1):
    return report(owner,1,"DAIRY",lead)

post("opening","2024-12-30T12:00:00Z",500,"count")
with patch("game.rolling.tomorrow",return_value=date(2024,12,31)):
    save_snapshot(owner,Scenario(change=10),forecast(Scenario(change=10),owner))
    assert not DailyForecast.objects.exists()
    save_due()
    save_due()
    first=DailyForecast.objects.get()
    original=first.predictions.copy()
    assert len(original)==16 and compare()["days"]==0
    post("same-day","2024-12-31T04:59:00Z",10)
    save_snapshot(owner,q,forecast(q,owner))
    first.refresh_from_db()
    assert first.predictions==original and first.stock_version==1
with patch("game.rolling.tomorrow",return_value=date(2025,1,1)):
    save_due()
    post("a","2024-12-31T05:00:00Z",7)
    post("b","2024-12-31T13:00:00Z",3)
    post("return","2024-12-31T14:00:00Z",1,"return")
    partial=compare()
    assert partial["days"]==0 and partial["rows"][0]["actual"]==10
    assert partial["rows"][0]["status"]=="partial"
    second=DailyForecast.objects.order_by("issued").last().predictions
with patch("game.rolling.tomorrow",return_value=date(2025,1,3)):
    assert compare()["days"]==1
    assert compare()["rows"][1]["status"]=="missing"
    post("zero","2025-01-01T12:00:00Z",0)
    result=compare()
    assert result["days"]==2
    assert math.isclose(result["wape"],10*(abs(original[0]-10)+second[0]))
    expected=((math.log1p(original[0])-math.log(11))**2+math.log1p(second[0])**2)/2
    assert math.isclose(result["nwrmsle"],math.sqrt(expected))
    assert compare(2)["wape"] is None and compare(2)["days"]==1
    assert compare(16)["rows"][0]["forecast"]==original[15]
    assert report(other,1,"DAIRY",1)["rows"]==[]
    assert report(owner,2,"DAIRY",1)["rows"]==[]
    assert report(owner,1,"AUTOMOTIVE",1)["rows"]==[]
    post("late","2025-01-01T13:00:00Z",4)
    assert compare()["rows"][1]["actual"]==4 and compare()["wape"]!=result["wape"]
with patch("game.rolling.tomorrow",return_value=date(2025,3,1)):
    assert not compare()["rows"]
mix=metrics([dict(actual=0,forecast=1,weight=1.25),dict(actual=2,forecast=2,weight=1)])
assert math.isclose(mix["nwrmsle"],math.log(2)*math.sqrt(1.25/2.25))
print("PASS daily scheduler, immutable snapshots, lead selection, Ecuador midnight, late sales, missing and zero reports, weighted scores and isolation")
