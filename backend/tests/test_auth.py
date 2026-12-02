"""Spec 002 · T01/T02: authentication, groups, CSRF and session lifecycle."""

from datetime import timedelta

import pytest
from django.contrib.sessions.models import Session
from django.core.management import CommandError, call_command
from django.utils import timezone
from rest_framework.test import APIClient

from .conftest import PASSWORD, csrf, login, make_user, send


@pytest.mark.django_db
def test_health_is_public_and_has_no_secrets(api):
    response = api.get("/api/health/")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


@pytest.mark.django_db
def test_csrf_endpoint_sets_cookie_and_returns_token(api):
    response = api.get("/api/auth/csrf/")
    assert response.status_code == 200
    assert response.json()["csrf_token"]
    assert response.cookies["csrftoken"]["httponly"]


# T01 ------------------------------------------------------------------------


@pytest.mark.django_db
@pytest.mark.parametrize(("username", "role"), [("staff_demo", "staff"), ("admin_demo", "admin")])
def test_login_returns_profile_with_role(api, staff_user, admin_user, username, role):
    response = login(api, username)
    assert response.status_code == 200
    body = response.json()
    assert body["user"]["username"] == username
    assert body["user"]["role"] == role
    assert body["csrf_token"]
    cookie = response.cookies["sessionid"]
    assert cookie["httponly"] and cookie["samesite"] == "Lax"
    assert int(cookie["max-age"]) == 8 * 60 * 60


@pytest.mark.django_db
def test_wrong_password_unknown_user_and_no_group_get_same_generic_error(
    api, staff_user, no_group_user
):
    responses = [
        login(api, "staff_demo", "incorrecta"),
        login(api, "no_existe", "incorrecta"),
        login(api, "sin_grupo"),
    ]
    assert {r.status_code for r in responses} == {401}
    assert len({str(r.json()) for r in responses}) == 1
    assert responses[0].json()["code"] == "not_authenticated"
    assert "_auth_user_id" not in api.session


@pytest.mark.django_db
def test_inactive_user_cannot_log_in(api):
    make_user("inactivo", "staff_restaurant", is_active=False)
    assert login(api, "inactivo").status_code == 401


@pytest.mark.django_db
def test_me_requires_authenticated_restaurant_user(api, staff_client, no_group_user):
    assert APIClient().get("/api/auth/me/").json()["code"] == "not_authenticated"

    me = staff_client.get("/api/auth/me/")
    assert me.status_code == 200
    assert me.json() == {
        "id": me.json()["id"],
        "username": "staff_demo",
        "first_name": "Lucía",
        "last_name": "Prueba",
        "email": "staff_demo@example.invalid",
        "role": "staff",
    }
    assert "no-store" in me["Cache-Control"]

    # A session belonging to a user without group (e.g. removed from it) is denied.
    other = APIClient()
    other.force_login(no_group_user)
    denied = other.get("/api/auth/me/")
    assert denied.status_code == 403
    assert denied.json()["code"] == "permission_denied"


@pytest.mark.django_db
def test_removed_from_group_loses_access_immediately(staff_client, staff_user):
    staff_user.groups.clear()
    assert staff_client.get("/api/auth/me/").status_code == 403


@pytest.mark.django_db
def test_logout_invalidates_session_and_old_cookie(staff_client):
    old_session = staff_client.cookies["sessionid"].value
    assert staff_client.post("/api/auth/logout/").status_code == 403  # CSRF required
    token = csrf(staff_client)
    assert staff_client.post("/api/auth/logout/", HTTP_X_CSRFTOKEN=token).status_code == 204
    assert staff_client.get("/api/auth/me/").status_code == 403

    replay = APIClient()
    replay.cookies["sessionid"] = old_session
    assert replay.get("/api/auth/me/").status_code == 403
    assert not Session.objects.filter(session_key=old_session).exists()


@pytest.mark.django_db
def test_session_persists_across_requests(staff_client):
    for _ in range(3):
        assert staff_client.get("/api/auth/me/").status_code == 200


@pytest.mark.django_db
def test_login_rotates_session_key(api, staff_user):
    csrf(api)
    api.session.save()
    before = api.session.session_key
    login(api, "staff_demo")
    assert api.cookies["sessionid"].value != before


# T02 ------------------------------------------------------------------------


@pytest.mark.django_db
def test_login_without_or_with_invalid_csrf_is_rejected(api, staff_user):
    payload = {"username": "staff_demo", "password": PASSWORD}
    missing = api.post("/api/auth/login/", payload, format="json")
    csrf(api)
    invalid = api.post("/api/auth/login/", payload, format="json", HTTP_X_CSRFTOKEN="x" * 64)
    for response in (missing, invalid):
        assert response.status_code == 403
        assert response.json()["code"] == "csrf_failed"
    assert "_auth_user_id" not in api.session


@pytest.mark.django_db
def test_csrf_token_from_before_login_is_rotated(api, staff_user):
    old_token = csrf(api)
    response = api.post(
        "/api/auth/login/",
        {"username": "staff_demo", "password": PASSWORD},
        format="json",
        HTTP_X_CSRFTOKEN=old_token,
    )
    assert response.status_code == 200
    assert response.json()["csrf_token"] != old_token


@pytest.mark.django_db
def test_expired_session_is_rejected(staff_client):
    key = staff_client.cookies["sessionid"].value
    Session.objects.filter(session_key=key).update(
        expire_date=timezone.now() - timedelta(seconds=1)
    )
    response = staff_client.get("/api/auth/me/")
    assert response.status_code == 403
    assert response.json()["code"] == "not_authenticated"


@pytest.mark.django_db
def test_malformed_login_payload_is_validation_error(api):
    response = api.post(
        "/api/auth/login/", {"username": ""}, format="json", HTTP_X_CSRFTOKEN=csrf(api)
    )
    assert response.status_code == 400
    body = response.json()
    assert body["code"] == "validation_error"
    assert set(body["fields"]) == {"username", "password"}


@pytest.mark.django_db
def test_unknown_api_route_is_404_without_trace(api):
    response = api.get("/api/no-existe/")
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


@pytest.mark.django_db
def test_django_admin_is_restricted_to_superusers(staff_user):
    staff_user.is_staff = True
    staff_user.save()
    client = APIClient()
    client.force_login(staff_user)
    assert client.get("/admin/").status_code == 302  # redirected to admin login


# create_staff command --------------------------------------------------------


@pytest.mark.django_db
def test_create_staff_command_creates_admin_with_env_password(monkeypatch):
    monkeypatch.setenv("MESAFLOW_STAFF_PASSWORD", PASSWORD)
    call_command("create_staff", "nueva_admin", email="a@example.invalid", admin=True)
    client = APIClient(enforce_csrf_checks=True)
    response = login(client, "nueva_admin")
    assert response.status_code == 200
    assert response.json()["user"]["role"] == "admin"

    # Re-running demotes to staff without duplicating the account.
    call_command("create_staff", "nueva_admin", email="a@example.invalid")
    assert APIClient().get("/api/auth/me/").status_code == 403
    client2 = APIClient(enforce_csrf_checks=True)
    assert login(client2, "nueva_admin").json()["user"]["role"] == "staff"


@pytest.mark.django_db
def test_create_staff_rejects_weak_or_missing_password(monkeypatch):
    monkeypatch.setenv("MESAFLOW_STAFF_PASSWORD", "123")
    with pytest.raises(CommandError):
        call_command("create_staff", "debil", email="d@example.invalid")
    monkeypatch.delenv("MESAFLOW_STAFF_PASSWORD")
    monkeypatch.setattr("os.isatty", lambda fd: False)
    with pytest.raises(CommandError):
        call_command("create_staff", "sin_clave", email="s@example.invalid")


def test_profile_updates_only_own_name_and_email(staff_client, staff_user):
    response = send(
        staff_client,
        "patch",
        "/api/auth/me/",
        {"first_name": "Lola", "last_name": "", "email": "lola@example.invalid"},
    )
    assert response.status_code == 200
    assert (response.json()["first_name"], response.json()["role"]) == ("Lola", "staff")
    staff_user.refresh_from_db()
    assert staff_user.email == "lola@example.invalid"


@pytest.mark.parametrize("field", ["username", "role", "password", "is_superuser", "groups", "id"])
def test_profile_rejects_protected_fields(staff_client, staff_user, field):
    response = send(staff_client, "patch", "/api/auth/me/", {field: "admin", "first_name": "X"})
    assert response.status_code == 400
    staff_user.refresh_from_db()
    assert (staff_user.first_name, staff_user.is_superuser) == ("Lucía", False)


def test_profile_requires_session_and_csrf(staff_client):
    assert staff_client.patch("/api/auth/me/", {"first_name": "X"}).status_code == 403
    assert send(APIClient(), "patch", "/api/auth/me/", {"first_name": "X"}).status_code == 403
