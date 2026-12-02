"""Spec 001 · T22 local: health, session auth, CSRF, PostgreSQL write and GiST constraint."""

from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from apps.spike.models import SpikeNote

PASSWORD = "S3gura-de-prueba!"


@pytest.fixture
def user(db):
    return get_user_model().objects.create_user("staff_demo", "staff@example.invalid", PASSWORD)


@pytest.fixture
def client():
    return APIClient(enforce_csrf_checks=True)


def get_csrf(client) -> str:
    response = client.get("/api/auth/csrf/")
    assert response.status_code == 200
    assert "csrftoken" in response.cookies
    return response.json()["csrf_token"]


def do_login(client, username="staff_demo", password=PASSWORD):
    token = get_csrf(client)
    return client.post(
        "/api/auth/login/",
        {"username": username, "password": password},
        format="json",
        HTTP_X_CSRFTOKEN=token,
    )


def note_payload(start, minutes=90, resource="M01"):
    return {
        "resource": resource,
        "text": "Nota de prueba",
        "start_at": start.isoformat(),
        "end_at": (start + timedelta(minutes=minutes)).isoformat(),
    }


@pytest.mark.django_db
def test_health_reports_database_without_secrets(client):
    response = client.get("/api/health/")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}
    assert "no-cache" in response["Cache-Control"] or "no-store" in response["Cache-Control"]


@pytest.mark.django_db
def test_login_without_csrf_is_rejected(client, user):
    response = client.post(
        "/api/auth/login/", {"username": "staff_demo", "password": PASSWORD}, format="json"
    )
    assert response.status_code == 403
    assert response.json()["code"] == "csrf_failed"
    assert "_auth_user_id" not in client.session


@pytest.mark.django_db
def test_login_with_invalid_token_is_rejected(client, user):
    get_csrf(client)
    response = client.post(
        "/api/auth/login/",
        {"username": "staff_demo", "password": PASSWORD},
        format="json",
        HTTP_X_CSRFTOKEN="invalid-token",
    )
    assert response.status_code == 403
    assert response.json()["code"] == "csrf_failed"


@pytest.mark.django_db
def test_login_wrong_password_is_generic(client, user):
    wrong = do_login(client, password="incorrecta")
    unknown = do_login(client, username="no_existe", password="incorrecta")
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()
    assert wrong.json()["code"] == "not_authenticated"


@pytest.mark.django_db
def test_session_login_me_and_logout(client, user):
    response = do_login(client)
    assert response.status_code == 200
    assert response.json()["user"]["username"] == "staff_demo"
    session_cookie = response.cookies["sessionid"]
    assert session_cookie["httponly"]
    assert session_cookie["samesite"] == "Lax"

    me = client.get("/api/auth/me/")
    assert me.status_code == 200
    assert me.json()["email"] == "staff@example.invalid"
    assert "no-store" in me["Cache-Control"]

    # Logout requires the rotated CSRF token.
    assert client.post("/api/auth/logout/").status_code == 403
    token = get_csrf(client)
    assert client.post("/api/auth/logout/", HTTP_X_CSRFTOKEN=token).status_code == 204

    after = client.get("/api/auth/me/")
    assert after.status_code == 403
    assert after.json()["code"] == "not_authenticated"


@pytest.mark.django_db
def test_reusing_old_session_cookie_after_logout_is_rejected(user):
    first = APIClient(enforce_csrf_checks=True)
    do_login(first)
    old_session = first.cookies["sessionid"].value
    first.post("/api/auth/logout/", HTTP_X_CSRFTOKEN=get_csrf(first))

    attacker = APIClient()
    attacker.cookies["sessionid"] = old_session
    assert attacker.get("/api/auth/me/").status_code == 403


@pytest.mark.django_db
def test_anonymous_cannot_read_or_write_private_endpoint(client):
    assert client.get("/api/spike/notes/").status_code == 403
    token = get_csrf(client)
    start = timezone.now() + timedelta(days=1)
    response = client.post(
        "/api/spike/notes/", note_payload(start), format="json", HTTP_X_CSRFTOKEN=token
    )
    assert response.status_code == 403
    assert SpikeNote.objects.count() == 0


@pytest.mark.django_db
def test_private_write_requires_csrf_and_persists(client, user):
    do_login(client)
    start = timezone.now().replace(microsecond=0) + timedelta(days=1)

    no_csrf = client.post("/api/spike/notes/", note_payload(start), format="json")
    assert no_csrf.status_code == 403
    assert no_csrf.json()["code"] == "csrf_failed"
    assert SpikeNote.objects.count() == 0

    token = get_csrf(client)
    created = client.post(
        "/api/spike/notes/", note_payload(start), format="json", HTTP_X_CSRFTOKEN=token
    )
    assert created.status_code == 201
    assert SpikeNote.objects.get().created_by == user

    listed = client.get("/api/spike/notes/")
    assert [n["id"] for n in listed.json()] == [created.json()["id"]]


@pytest.mark.django_db
def test_overlap_is_rejected_by_api_and_adjacent_is_allowed(client, user):
    do_login(client)
    token = get_csrf(client)
    start = timezone.now().replace(microsecond=0) + timedelta(days=1)

    def post(payload):
        return client.post("/api/spike/notes/", payload, format="json", HTTP_X_CSRFTOKEN=token)

    assert post(note_payload(start)).status_code == 201
    overlap = post(note_payload(start + timedelta(minutes=30)))
    assert overlap.status_code == 409
    assert overlap.json()["code"] == "booking_conflict"
    assert post(note_payload(start + timedelta(minutes=90))).status_code == 201  # [) adjacent
    assert post(note_payload(start, resource="M02")).status_code == 201  # other resource
    assert SpikeNote.objects.count() == 3


@pytest.mark.django_db
def test_gist_constraint_protects_direct_inserts():
    start = timezone.now() + timedelta(days=2)
    SpikeNote.objects.create(
        resource="M01", text="a", start_at=start, end_at=start + timedelta(minutes=90)
    )
    with pytest.raises(IntegrityError), transaction.atomic():
        SpikeNote.objects.create(
            resource="M01",
            text="b",
            start_at=start + timedelta(minutes=89),
            end_at=start + timedelta(minutes=120),
        )
    assert SpikeNote.objects.count() == 1


@pytest.mark.django_db
def test_validation_errors_are_normalized(client, user):
    do_login(client)
    token = get_csrf(client)
    start = timezone.now() + timedelta(days=1)
    payload = note_payload(start)
    payload["end_at"] = payload["start_at"]
    response = client.post("/api/spike/notes/", payload, format="json", HTTP_X_CSRFTOKEN=token)
    assert response.status_code == 400
    body = response.json()
    assert body["code"] == "validation_error"
    assert "end_at" in body["fields"]
