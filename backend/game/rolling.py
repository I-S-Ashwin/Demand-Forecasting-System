"""Build a private, dated model input for a single account and store family."""
import os
from datetime import date, timedelta, timezone
import pandas as pd
from django.utils import timezone as clock

ECUADOR = timezone(timedelta(hours=-5))

def tomorrow():
    return clock.now().astimezone(ECUADOR).date() + timedelta(days=1)

def live_dates():
    """Off by default: the app shows the dataset forecast. Set LIVE_DATES=1 to forecast from tomorrow."""
    return os.getenv("LIVE_DATES") == "1"

def first_day():
    # The sales data ends on 15 August 2017.
    return tomorrow() if live_dates() else date(2017, 8, 16)

def session_owner(cookies):
    from django.http import HttpRequest
    from django.contrib.sessions.middleware import SessionMiddleware
    from django.contrib.auth import get_user
    from .models import Player
    request = HttpRequest()
    request.COOKIES = cookies
    SessionMiddleware(lambda request: None).process_request(request)
    user = get_user(request)
    if user.is_authenticated:
        return Player.objects.filter(user=user).first()
    return Player.objects.filter(pk=request.session.get("guest"),user=None).first()

def inputs(archive, owner, start):
    from .models import StockEntry
    from django.db.models.functions import Coalesce, TruncDate
    from django.db.models import Sum
    store,family = archive.index[0]
    days = pd.date_range(end=start-pd.Timedelta(days=1),periods=364)
    # Map the last complete 52 weeks onto matching weekdays, never future sales.
    shift = (archive.columns[-1].weekday()-days[-1].weekday()) % 7
    end = len(archive.columns)-shift
    history = archive.iloc[:,end-364:end].copy()
    history.columns = days
    rows = StockEntry.objects.filter(owner=owner,store=store,family=family)
    last = rows.order_by("-version").first() if owner else None
    observed = {}
    if last:
        # Freeze a single ledger revision, including sales preceding a recount.
        totals = (rows.filter(version__lte=last.version,action="sale")
                  .annotate(at=Coalesce("occurred_at","recorded"))
                  .filter(at__gte=days[0].tz_localize(ECUADOR),at__lt=start.tz_localize(ECUADOR))
                  .annotate(day=TruncDate("at",tzinfo=ECUADOR))
                  .values("day").annotate(units=Sum("quantity")))
        observed = {pd.Timestamp(row["day"]):float(row["units"]) for row in totals}
        for day,value in observed.items():
            history.loc[:,day] = value
    info = dict(sales_days=sum(day in observed for day in days[-56:]),
                observed_days_364=len(observed), today_reported=days[-1] in observed,
                last_sale=max(observed).date().isoformat() if observed else None,
                stock_version=last.version if last else 0,
                time_zone="America/Guayaquil",
                fallback="Weekday-matched historical sales for unreported days")
    return history,info,last
