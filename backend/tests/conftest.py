import datetime
from zoneinfo import ZoneInfo

import pytest
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from rest_framework.test import APIClient

from apps.accounts.roles import ADMIN_GROUP, STAFF_GROUP
from apps.restaurant.models import Table

PASSWORD = "S3gura-de-prueba!"


def make_user(username, group=None, **extra):
    user = get_user_model().objects.create_user(
        username, f"{username}@example.invalid", PASSWORD, **extra
    )
    if group:
        user.groups.add(Group.objects.get(name=group))
    return user


@pytest.fixture
def staff_user(db):
    return make_user("staff_demo", STAFF_GROUP, first_name="Lucía", last_name="Prueba")


@pytest.fixture
def admin_user(db):
    return make_user("admin_demo", ADMIN_GROUP)


@pytest.fixture
def no_group_user(db):
    return make_user("sin_grupo")


@pytest.fixture
def api():
    """Client that enforces CSRF like a real browser session."""
    return APIClient(enforce_csrf_checks=True)


def csrf(client) -> str:
    response = client.get("/api/auth/csrf/")
    assert response.status_code == 200
    return response.json()["csrf_token"]


def login(client, username, password=PASSWORD):
    return client.post(
        "/api/auth/login/",
        {"username": username, "password": password},
        format="json",
        HTTP_X_CSRFTOKEN=csrf(client),
    )


@pytest.fixture
def staff_client(api, staff_user):
    assert login(api, staff_user.username).status_code == 200
    return api


@pytest.fixture
def admin_client(api, admin_user):
    assert login(api, admin_user.username).status_code == 200
    return api


class FrozenClock:
    """Controls apps.core.clock.now(); sessions keep using the real time."""

    def __init__(self):
        self.set("2027-01-12 10:00")

    def set(self, local_time: str):
        naive = datetime.datetime.fromisoformat(local_time)
        self.value = naive.replace(tzinfo=ZoneInfo("Europe/Madrid"))


@pytest.fixture
def frozen(monkeypatch):
    """Tuesday 12/01/2027 10:00 in Madrid."""
    clock = FrozenClock()
    monkeypatch.setattr("apps.core.clock.now", lambda: clock.value)
    return clock


@pytest.fixture
def make_table(db):
    def build(code="M01", capacity=2, zone="INTERIOR", **extra):
        return Table.objects.create(code=code, capacity=capacity, zone=zone, **extra)

    return build


def booking_data(**overrides) -> dict:
    return {
        "date": "2027-01-12",
        "time": "14:00",
        "guests": 2,
        "customer_name": "Persona Demo",
        "customer_email": "demo@example.invalid",
        "customer_phone": "600 000 001",
        "notes": "",
        **overrides,
    }


def send(client, method, path, data=None, *, key=None):
    """Write request with a fresh CSRF token and, optionally, an idempotency key."""
    headers = {"X-CSRFToken": csrf(client)}
    if key:
        headers["Idempotency-Key"] = str(key)
    return getattr(client, method)(path, data or {}, format="json", headers=headers)
