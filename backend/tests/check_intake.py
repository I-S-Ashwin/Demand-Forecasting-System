"""Exercise the upload, API and export folder without touching manager data."""
import os
import tempfile
from pathlib import Path
from unittest.mock import patch
import django
from django.conf import settings

os.environ["DJANGO_SETTINGS_MODULE"]="config.settings"
settings.DATABASES["default"]={"ENGINE":"django.db.backends.sqlite3","NAME":":memory:"}
django.setup()
from django.core.management import call_command
from django.contrib.auth.models import User
from django.test import Client
from django.core.files.uploadedfile import SimpleUploadedFile
from game.models import StockEntry
import pos_bridge

call_command("migrate",verbosity=0)
client=Client(enforce_csrf_checks=True)
base="/api/inventory/"
assert client.get(base+"connection").status_code==403
client.force_login(User.objects.create_user(username="manager"))
client.get("/api/profile")
csrf={"HTTP_X_CSRFTOKEN":client.cookies["csrftoken"].value}
def key(action):
    return client.post(base+"connection",{"action":action},content_type="application/json",**csrf)
token=key("create").json()["token"]
assert key("create").status_code==409
headers="event_id,occurred_at,store,family,action,quantity\n"
date="2025-01-01T08:00:00Z"
opening=headers+f"a,{date},1,DAIRY,count,20\nb,{date},1,DAIRY,sale,3.25\n"
def upload(text,proof=""):
    return client.post(base+"import",{"file":SimpleUploadedFile("test.csv",text.encode()),"proof":proof},**csrf)
def event(id,action,units):
    return dict(event_id=id,occurred_at=date,store=1,family="DAIRY",action=action,quantity=units)
def post(rows,secret=token):
    return Client().post(base+"pos",{"events":rows},content_type="application/json",HTTP_AUTHORIZATION="Bearer "+secret)
assert post([event("s","sale",1)]).status_code==400
preview=upload(opening).json()
assert not StockEntry.objects.exists(),preview
assert upload(opening,preview["proof"]).json()["added"]==2
assert post([event("b","sale",3.25)]).json()["skipped"]==1
assert post([event("b","sale",4)]).status_code==400
assert post([event("x","receipt",5),event("y","sale",100)]).status_code==400
assert StockEntry.objects.count()==2
extra=headers+f"c,{date},1,DAIRY,receipt,3\n"
pending=upload(extra).json()
assert post([event("d","return",1),event("e","waste",2)]).status_code==200
assert upload(extra,pending["proof"]).status_code==400
def forward(rows,secret):
    response=post(rows,secret)
    assert response.status_code==200,response.content
    return response.json()
with tempfile.TemporaryDirectory() as folder, patch.object(pos_bridge,"send",forward):
    path=Path(folder)/"inbox"/"file.csv"
    path.parent.mkdir()
    for _ in range(2):
        path.write_text(extra)
        assert pos_bridge.process(path,token)=="archive"
    path.write_text("bad header")
    assert pos_bridge.process(path,token)=="rejected"
assert StockEntry.objects.last().balance==18.75
assert client.get(base+"connection").json()["last_received"]
# Freeze Ecuador time at year end to verify the next 16 days and rollover.
from datetime import datetime, timezone
from forecast import forecast, Scenario
from game.rolling import session_owner
from game.models import Player
owner = session_owner({name:c.value for name,c in client.cookies.items()})
assert owner and owner == Player.objects.get(user__username="manager")
with patch("game.rolling.tomorrow",return_value=datetime(2025,1,2).date()):
    q=Scenario()
    first=forecast(q,owner)
    assert first["history"][-1]==3.25 and first["plan"]["on_hand"]==18.75
    assert first["rolling"]["sales_days"]==1
    assert forecast(q)["rolling"]["sales_days"]==0
    assert post([event("latest","sale",2)]).status_code==200
    changed=forecast(q,owner)
    assert changed["history"][-1]==5.25
    assert changed["plan"]["on_hand"]==16.75
    assert changed["series"]["Last week"]!=first["series"]["Last week"]
    assert post([event("more","receipt",6)]).status_code==200
    delivered=forecast(q,owner)
    assert delivered["plan"]["on_hand"]==22.75
    assert delivered["series"]==changed["series"]
    assert forecast(Scenario(mode="Replay"),owner)["iso_dates"][0]=="2017-07-31"
    assert forecast(Scenario(archive=True),owner)["iso_dates"][0]=="2017-08-16"
with patch("game.rolling.tomorrow",return_value=datetime(2025,1,3).date()):
    assert forecast(q,owner)["history"][-2]==5.25
with patch("game.rolling.tomorrow",return_value=datetime(2025,12,31).date()):
    dates=forecast(q,owner)["iso_dates"]
    assert len(set(dates))==16 and dates[0]=="2025-12-31" and dates[-1]=="2026-01-15"
# Full input coverage including a reported zero, verified against explicit model inputs.
from datetime import timedelta
events=[]
for n in range(364):
    day=datetime(2025,1,2,tzinfo=timezone.utc)+timedelta(days=n,hours=6)
    events.append(dict(event("day-"+str(n),"sale",n%2),occurred_at=day.isoformat()))
opening=dict(event("physical","count",500),occurred_at="2025-01-02T05:00:00Z")
assert post([opening,*events]).status_code==200
with patch("game.rolling.tomorrow",return_value=datetime(2026,1,1).date()):
    full=forecast(q,owner)
    assert full["rolling"]["observed_days_364"]==364
    assert full["rolling"]["sales_days"]==56
    assert full["history"]==[0,1]*28
    assert full["plan"]["on_hand"]==318
    assert full["series"]==forecast(Scenario(recent=[0,1]*28),owner)["series"]
    assert forecast(Scenario(store=2),owner)["rolling"]["sales_days"]==0
    assert forecast(Scenario(family="AUTOMOTIVE"),owner)["rolling"]["sales_days"]==0
print("PASS complete 364-day feed, confirmed zero, store and family isolation")
print("PASS rolling sales, stock, account isolation, day and year rollover, archive and replay")
assert key("revoke").status_code==200
assert post([event("s","sale",1)]).status_code==401
print("PASS CSV preview, stale confirmation, duplicate replay, rollback, POS bridge and revocation")
