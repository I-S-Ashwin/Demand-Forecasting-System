from django.contrib import admin
from django.urls import path
from game.views import profile
from game.stock import inventory
from game import intake

urlpatterns = [
    path("api/inventory/import", intake.upload),
    path("api/inventory/connection", intake.connection),
    path("api/inventory/pos", intake.receive),
    path("api/inventory", inventory), path("admin/", admin.site.urls), path("api/profile", profile)]
