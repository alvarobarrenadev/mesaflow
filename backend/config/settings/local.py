"""Local development settings. Reads backend/.env (never committed)."""

from pathlib import Path

from config.env import load_env_file

load_env_file(Path(__file__).resolve().parent.parent.parent / ".env")

from .base import *  # noqa: E402,F403
from .base import env_bool, env_list  # noqa: E402

DEBUG = env_bool("DJANGO_DEBUG", default=True)
ALLOWED_HOSTS = env_list("ALLOWED_HOSTS", default="localhost,127.0.0.1")
CSRF_TRUSTED_ORIGINS = env_list(
    "CSRF_TRUSTED_ORIGINS",
    default="http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
)
