"""Archive unadjusted forecasts once. Join real sales by Ecuador trading date."""
import asyncio
import logging
import math
from datetime import date, timedelta
from django.db import close_old_connections
from django.db.models import Sum
from django.db.models.functions import Coalesce, TruncDate
from . import rolling
from .models import DailyForecast, StockEntry, Player

log = logging.getLogger("uvicorn.error")
DAY = timedelta(days=1)


def save_snapshot(owner, q, output):
    if not owner or not output.get("rolling") or q.change or q.recent is not None:
        return
    from forecast import flags
    issued = date.fromisoformat(output["iso_dates"][0]) - DAY
    if issued != rolling.tomorrow()-DAY:
        return
    info = output["rolling"]
    return DailyForecast.objects.get_or_create(
        owner=owner,store=q.store,family=q.family,issued=issued,
        defaults=dict(predictions=output["series"]["Selected"],route=output["route"],
                      sales_days=info["sales_days"],stock_version=info["stock_version"],
                      weight=1 + .25*float(flags.loc[(q.store,q.family)])))[0]


def save_due():
    if not rolling.live_dates():
        return 0
    from forecast import Scenario, forecast
    today = rolling.tomorrow()-DAY
    fields = ("owner_id","store","family")
    # Registered managers retain tracking even while the browser is closed.
    pairs = set(StockEntry.objects.filter(owner__user__is_active=True).values_list(*fields).distinct())
    pairs.update(DailyForecast.objects.filter(owner__user__is_active=True).values_list(*fields).distinct())
    saved = set(DailyForecast.objects.filter(issued=today).values_list(*fields))
    failures = 0
    for owner_id,store,family in sorted(pairs-saved):
        try:
            owner = Player.objects.get(pk=owner_id)
            q = Scenario(store=store,family=family)
            save_snapshot(owner,q,forecast(q,owner))
        except Exception:
            failures += 1
            log.exception("Daily forecast failed for store %s, family %s. Will retry.",store,family)
    return failures


def run_batch():
    close_old_connections()
    try:
        return save_due()
    finally:
        close_old_connections()


async def scheduler():
    while True:
        try:
            await asyncio.to_thread(run_batch)
        except Exception:
            log.exception("Forecast scheduler will retry in one minute")
        await asyncio.sleep(60)


def metrics(rows):
    total = sum(r["actual"] for r in rows)
    absolute = sum(abs(r["forecast"]-r["actual"]) for r in rows)
    weight = sum(r["weight"] for r in rows)
    squared = sum(r["weight"]*(math.log1p(r["forecast"])-math.log1p(r["actual"]))**2 for r in rows)
    return dict(days=len(rows),wape=100*absolute/total if total else None,
                nwrmsle=math.sqrt(squared/weight) if weight else None)


def report(owner,store,family,lead):
    today = rolling.tomorrow()-DAY
    first = today-30*DAY
    offset = lead*DAY
    snapshots = DailyForecast.objects.filter(owner=owner,store=store,family=family,
        issued__range=(first-offset,today)).order_by("issued")
    sales = (StockEntry.objects.filter(owner=owner,store=store,family=family,action="sale")
        .annotate(day=TruncDate(Coalesce("occurred_at","recorded"),tzinfo=rolling.ECUADOR))
        .filter(day__range=(first,today)).values("day").annotate(units=Sum("quantity")))
    actuals = {r["day"]:float(r["units"]) for r in sales}
    rows = []
    saved = None
    for item in snapshots:
        target = item.issued+offset
        if item.issued==today:
            saved = item.created
        actual = actuals.get(target)
        status = ("pending" if target>today else "missing" if actual is None else
                  "partial" if target==today else "scored")
        rows.append(dict(date=target,issued=item.issued,forecast=item.predictions[lead-1],
                         actual=actual,status=status,weight=item.weight,sales_days=item.sales_days))
    completed = [row for row in rows if row["status"]=="scored"]
    return dict(**metrics(completed),lead=lead,rows=rows,saved=saved,today=today)

