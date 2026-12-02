from django.core.management.base import BaseCommand

from apps.core import clock
from apps.core.models import RateLimitBucket


class Command(BaseCommand):
    help = "Delete expired rate limit counters."

    def handle(self, *args, **options):
        deleted, _ = RateLimitBucket.objects.filter(expires_at__lte=clock.now()).delete()
        self.stdout.write(f"Contadores eliminados: {deleted}")
