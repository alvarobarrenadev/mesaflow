"""Database-backed rate limiting, valid across serverless instances (docs/security.md)."""

import datetime

from django.conf import settings
from django.db import connection
from django.utils.crypto import salted_hmac

from . import clock
from .exceptions import ApiError
from .models import RateLimitBucket

GLOBAL_SUBJECT = "*"


def client_ip(request) -> str | None:
    """IP from the META key trusted in this environment, or None if there is none."""
    key = settings.CLIENT_IP_META_KEY
    return (request.META.get(key) or None) if key else None


def _hash(scope: str, subject: str) -> str:
    return salted_hmac(f"rate-limit:{scope}", subject, algorithm="sha256").hexdigest()


def hit(scope: str, subject: str = GLOBAL_SUBJECT) -> None:
    """Count one attempt; raise 429 with Retry-After once the window limit is exceeded.

    Call it outside the business transaction, so failed attempts are counted too.
    """
    limit, window_seconds = settings.RATE_LIMITS[scope]
    now = clock.now()
    epoch = int(now.timestamp())
    start = datetime.datetime.fromtimestamp(epoch - epoch % window_seconds, tz=datetime.UTC)
    expires = start + datetime.timedelta(seconds=window_seconds)
    table = connection.ops.quote_name(RateLimitBucket._meta.db_table)
    with connection.cursor() as cursor:
        # The ORM upsert cannot increment an existing value.
        cursor.execute(
            f"INSERT INTO {table} (scope, subject_hash, window_start, count, expires_at) "
            "VALUES (%s, %s, %s, 1, %s) "
            "ON CONFLICT (scope, subject_hash, window_start) "
            f"DO UPDATE SET count = {table}.count + 1 RETURNING count",
            [scope, _hash(scope, subject), start, expires],
        )
        count = cursor.fetchone()[0]
    if count > limit:
        retry_after = max(1, int((expires - now).total_seconds()))
        raise ApiError("rate_limited", status_code=429, headers={"Retry-After": str(retry_after)})


def clear(scope: str, subject: str) -> None:
    RateLimitBucket.objects.filter(scope=scope, subject_hash=_hash(scope, subject)).delete()
