import pytest
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from rest_framework.test import APIClient

from apps.accounts.roles import ADMIN_GROUP, STAFF_GROUP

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
