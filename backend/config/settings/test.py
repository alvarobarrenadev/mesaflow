"""Automated test settings.

Uses the local DATABASE_URL only to derive the connection; Django creates and
destroys its own test_<name> database. Refuses any non-local database host so
tests can never run against a remote/production database.
"""

import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

from config.env import load_env_file

load_env_file(Path(__file__).resolve().parent.parent.parent / ".env")
os.environ.setdefault("SECRET_KEY", "test-only-not-a-secret")

from .base import *  # noqa: E402,F403
from .base import DATABASES  # noqa: E402

if DATABASES["default"]["HOST"] not in {"", "localhost", "127.0.0.1", "::1"}:
    raise ImproperlyConfigured("Tests must run against a local PostgreSQL server only.")

DEBUG = False
ALLOWED_HOSTS = ["testserver", "localhost"]
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
