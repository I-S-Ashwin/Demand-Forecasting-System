"""Exercise the Django profile actions against a separate in-memory database."""
import json
import os
import secrets

if __name__ == "__main__":
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    import django
    from django.conf import settings
    settings.DATABASES["default"]["NAME"] = ":memory:"
    django.setup()
    
    from django.core.management import call_command
    from django.test import Client
    from django.db import connection
    
    assert connection.settings_dict["NAME"] == ":memory:"
    call_command("migrate", interactive=False, verbosity=0)
    browser = Client(enforce_csrf_checks=True)
    url = "/api/profile"
    assert browser.get(url).json()["name"] == "Guest"
    assert browser.post(url, data="{}", content_type="application/json").status_code == 403

    def submit(action, **args):
        response = browser.post(url, data=json.dumps(dict(action=action, **args)),
            content_type="application/json", HTTP_X_CSRFTOKEN=browser.cookies["csrftoken"].value)
        assert response.status_code == 200, (action, response.status_code)
        return response.json()

    avatar = dict(person=2, shirt=1, style="Cap", skin=1, glasses=True)
    assert submit("look", avatar=avatar)["avatar"] == avatar
    account = dict(name="qa_manager", password=secrets.token_urlsafe(24))
    assert submit("register", **account)["authenticated"]
    assert "First Forecast" in submit("inspect", scenario={}, compare=True)["badges"]
    played = submit("play", scenario={}, terms={})
    assert len(played["result"]["days"]) == 16
    assert not submit("logout")["authenticated"]
    saved = submit("login", **account)
    assert saved["avatar"] == avatar and len(saved["history"]) == 1
    print("PASS · register, login, logout, look, inspect, play, persistence and CSRF")

