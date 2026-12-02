#!/usr/bin/env bash
# Starts Django for Playwright against a dedicated E2E database (never demo/production).
# Local default: postgres:///mesaflow_e2e over the Unix socket. CI passes its own DATABASE_URL.
set -euo pipefail

cd "$(dirname "$0")/../backend"
PYTHON="${PYTHON:-.venv/bin/python}"

export DJANGO_SETTINGS_MODULE=config.settings.local
export DJANGO_DEBUG=false
export DATABASE_URL="${E2E_DATABASE_URL:-postgres:///mesaflow_e2e}"
export ALLOWED_HOSTS=localhost,127.0.0.1
export CSRF_TRUSTED_ORIGINS="http://127.0.0.1:${E2E_WEB_PORT:-4174}"
export SECRET_KEY="${SECRET_KEY:-e2e-only-not-a-secret}"

case "$DATABASE_URL" in
  postgres:///*)
    db_name="${DATABASE_URL#postgres:///}"
    # No "grep -q" here: with pipefail it can kill psql early and look like a missing database.
    if [ "$(psql -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname = '$db_name'")" != 1 ]; then
      createdb "$db_name"
    fi
    ;;
  *localhost* | *127.0.0.1*) ;;
  *)
    echo "Refusing to run E2E against a non-local database." >&2
    exit 1
    ;;
esac

"$PYTHON" manage.py migrate --noinput
"$PYTHON" manage.py seed_demo
MESAFLOW_STAFF_PASSWORD="${E2E_STAFF_PASSWORD:-E2e-Panel-2026!}" \
  "$PYTHON" manage.py create_staff e2e_staff --email e2e@example.com \
  --first-name Elena --last-name Marín
MESAFLOW_STAFF_PASSWORD="${E2E_STAFF_PASSWORD:-E2e-Panel-2026!}" \
  "$PYTHON" manage.py create_staff e2e_admin --email e2e-admin@example.com \
  --first-name Adela --last-name Ruiz --admin
# Repeated runs share the IP: start without accumulated attempts.
"$PYTHON" manage.py shell -c \
  "from apps.core.models import RateLimitBucket; RateLimitBucket.objects.all().delete()"
exec "$PYTHON" manage.py runserver "127.0.0.1:${E2E_API_PORT:-8010}" --noreload
