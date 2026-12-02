"""Single source of "now" so tests can control time (call as clock.now())."""

from django.utils import timezone


def now():
    return timezone.now()
