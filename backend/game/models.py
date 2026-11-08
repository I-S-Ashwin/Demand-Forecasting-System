from django.db import models
from django.contrib.auth.models import User


class Player(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, null=True)
    avatar = models.JSONField(default=dict)
    badges = models.JSONField(default=list)
    patterns = models.JSONField(default=list)
    stores = models.JSONField(default=list)
    history = models.JSONField(default=list)


class StockEntry(models.Model):
    owner = models.ForeignKey(Player, on_delete=models.CASCADE)
    store = models.PositiveSmallIntegerField()
    family = models.CharField(max_length=100)
    version = models.PositiveIntegerField()
    action = models.CharField(max_length=12)
    quantity = models.DecimalField(max_digits=14, decimal_places=3)
    balance = models.DecimalField(max_digits=14, decimal_places=3)
    recorded = models.DateTimeField(auto_now_add=True)
    source = models.CharField(max_length=12, default="manual")
    event_id = models.CharField(max_length=128, null=True)
    occurred_at = models.DateTimeField(null=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["owner", "store", "family", "version"], name="one_stock_revision"),
            models.UniqueConstraint(fields=["owner","store","event_id"], name="one_external_event")
        ]


class POSConnection(models.Model):
    owner = models.OneToOneField(Player, on_delete=models.CASCADE)
    digest = models.CharField(max_length=64, unique=True)
    created = models.DateTimeField(auto_now_add=True)
    last_received = models.DateTimeField(null=True)


class DailyForecast(models.Model):
    owner = models.ForeignKey(Player, on_delete=models.CASCADE)
    store = models.PositiveSmallIntegerField()
    family = models.CharField(max_length=100)
    issued = models.DateField()
    created = models.DateTimeField(auto_now_add=True)
    predictions = models.JSONField()
    weight = models.FloatField()
    route = models.CharField(max_length=100)
    sales_days = models.PositiveSmallIntegerField()
    stock_version = models.PositiveIntegerField()

    class Meta:
        constraints = [models.UniqueConstraint(
            fields=["owner","store","family","issued"], name="one_daily_forecast")]

