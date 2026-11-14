"""One atomic ledger for manual CSV imports and unattended POS messages."""
import csv
import hashlib
import io
import json
import secrets
from decimal import Decimal
from typing import Literal

from django.core import signing
from django.db import IntegrityError, OperationalError, transaction
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST, require_http_methods
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, ValidationError

from .models import POSConnection, StockEntry
from .views import player, error


class Event(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    event_id: str = Field(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_.:/-]{0,127}$")
    occurred_at: AwareDatetime
    store: int = Field(ge=1, le=54)
    family: str = Field(min_length=1, max_length=100)
    action: Literal["count","receipt","sale","return","waste"]
    quantity: Decimal = Field(ge=0, le=100000000, decimal_places=3)


class Batch(BaseModel):
    events: list[Event] = Field(min_length=1, max_length=2000)


def parse(rows):
    from forecast import sales
    if not isinstance(rows, list) or not 1 <= len(rows) <= 2000:
        raise ValueError("Send 1 to 2,000 rows per batch.")
    events = []
    for number, row in enumerate(rows, 1):
        try:
            if not isinstance(row,dict) or any(isinstance(row.get(k),bool) for k in ("store","quantity")):
                raise ValueError
            date = row.get("occurred_at")
            if not isinstance(date,str) or "T" not in date:
                raise ValueError
            data = dict(row)
            data["family"] = data["family"].strip().upper()
            data["action"] = data["action"].strip().lower()
            event = Event(**data)
        except (KeyError, AttributeError, TypeError, ValueError, ValidationError):
            raise ValueError(f"Row {number} has invalid fields. Check the template, timestamp with time zone, action and quantity.") from None
        if (event.store,event.family) not in sales.index:
            raise ValueError(f"Row {number} has an unknown store or family.")
        if event.occurred_at > timezone.now():
            raise ValueError(f"Row {number} is in the future. Check the time zone.")
        if event.action not in ("count","sale") and not event.quantity:
            raise ValueError(f"Row {number} needs a positive quantity.")
        events.append(event)
    return sorted(events, key=lambda e:e.occurred_at)


def process(owner, events, source, preview=False, proof=None):
    # Validate the entire batch before writing any entries. IDs span both channels.
    pending = []
    changes = {}
    skipped = 0
    ids = [e.event_id for e in events]
    seen = {}
    for start in range(0,len(ids),450):
        for row in StockEntry.objects.filter(owner=owner,event_id__in=ids[start:start+450]):
            seen[row.store,row.event_id] = row
    for e in events:
        prior = seen.get((e.store,e.event_id))
        if prior:
            if (prior.action,prior.family,prior.quantity,prior.occurred_at) != (e.action,e.family,e.quantity,e.occurred_at):
                raise ValueError(f"Event {e.event_id} already exists with different values.")
            skipped += 1
            continue
        key = (e.store,e.family)
        if key not in changes:
            last = StockEntry.objects.filter(owner=owner,store=e.store,family=e.family).order_by("-version").first()
            changes[key] = dict(store=e.store,family=e.family, before=last.balance if last else None,
                balance=last.balance if last else None,version=last.version if last else 0,
                timestamp=(last.occurred_at or last.recorded) if last else None)
        state = changes[key]
        if state["timestamp"] and e.occurred_at < state["timestamp"]:
            raise ValueError(f"{e.event_id} predates the latest stock update. Reconcile the count before importing.")
        balance = state["balance"]
        if e.action == "count":
            balance = e.quantity
        elif balance is None:
            raise ValueError(f"Store {e.store}, {e.family} needs an opening count before {e.event_id}.")
        elif e.action in ("receipt","return"):
            balance += e.quantity
        else:
            balance -= e.quantity
        if not 0 <= balance <= 100000000:
            raise ValueError(f"{e.event_id} would take stock outside 0–100,000,000 units.")
        state.update(balance=balance, timestamp=e.occurred_at, version=state["version"]+1)
        pending.append(StockEntry(owner=owner,source=source,version=state["version"],balance=balance,**e.model_dump()))
        seen[e.store,e.event_id] = e

    summary = dict(added=len(pending), skipped=skipped, changes=list(changes.values()))
    if source=="csv":
        fingerprint = hashlib.sha256(repr((owner.pk,events,summary)).encode()).hexdigest()
        if preview:
            return dict(**summary, proof=signing.dumps(fingerprint,salt="stock-preview"))
        if not proof or signing.loads(proof,salt="stock-preview",max_age=900) != fingerprint:
            raise ValueError("File or balance changed. Preview again before saving.")
    StockEntry.objects.bulk_create(pending,batch_size=80)
    return summary


def apply(owner, rows, source, **options):
    try:
        events = parse(rows)
        with transaction.atomic():
            summary = process(owner,events,source,**options)
        return JsonResponse(summary)
    except signing.BadSignature:
        return error("Preview expired. Preview the file again.")
    except ValueError as exc:
        return error(str(exc))
    except (IntegrityError,OperationalError):
        return JsonResponse({"detail":"Stock changed or storage is busy. Refresh and retry."},status=409)


@require_POST
def upload(request):
    file = request.FILES.get("file")
    if not file or file.size > 2_000_000:
        return error("Choose a UTF-8 CSV under 2 MB.")
    try:
        reader = csv.DictReader(io.StringIO(file.read().decode("utf-8-sig"), newline=""),strict=True)
        headers = [h.strip().lower() for h in reader.fieldnames or []]
        if sorted(headers) != sorted(Event.model_fields):
            return error("Use the six column names from the CSV template.")
        reader.fieldnames = headers
        rows = []
        for row in reader:
            rows.append(row)
            if len(rows)>2000:
                return error("Split the file into batches of at most 2,000 rows.")
    except (csv.Error,UnicodeError):
        return error("Invalid CSV. Save as UTF-8 with comma separators.")
    proof = request.POST.get("proof")
    return apply(player(request),rows,"csv",preview=not proof,proof=proof)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


@never_cache
@require_http_methods(["GET","POST"])
def connection(request):
    if not request.user.is_authenticated:
        return JsonResponse({"detail":"Sign in to connect your POS."},status=403)
    owner = player(request)
    if request.method=="GET":
        link = POSConnection.objects.filter(owner=owner).first()
        return JsonResponse(dict(connected=bool(link),last_received=link.last_received if link else None))
    try:
        action = json.loads(request.body)["action"]
    except (KeyError,TypeError,ValueError):
        return error("Choose create or revoke.")
    if action=="revoke":
        POSConnection.objects.filter(owner=owner).delete()
        return JsonResponse({"connected":False})
    if action!="create":
        return error("Choose create or revoke.")
    token = secrets.token_urlsafe(36)
    try:
        POSConnection.objects.create(owner=owner,digest=digest(token))
    except IntegrityError:
        return JsonResponse({"detail":"Revoke the current key before creating another."},status=409)
    return JsonResponse({"connected":True,"token":token})


@csrf_exempt
@require_POST
def receive(request):
    # Machine-only endpoint. Browser session cookies grant no access here.
    auth = request.headers.get("Authorization","")
    if not auth.startswith("Bearer "):
        return JsonResponse({"detail":"POS bearer key required."},status=401)
    link = POSConnection.objects.select_related("owner").filter(digest=digest(auth[7:])).first()
    if not link:
        return JsonResponse({"detail":"Invalid or revoked POS key."},status=401)
    if request.content_type != "application/json":
        return error("Send application/json.")
    try:
        payload = json.loads(request.body)
        if not isinstance(payload,dict) or set(payload)!={"events"}:
            return error("Send a JSON object with an events array.")
    except ValueError:
        return error("Invalid JSON.")
    response = apply(link.owner,payload["events"],"pos")
    if response.status_code==200:
        POSConnection.objects.filter(pk=link.pk).update(last_received=timezone.now())
    return response
