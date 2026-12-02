from django.db import models


class RateLimitBucket(models.Model):
    """Fixed-window counter. Subjects are stored as keyed hashes, never in clear."""

    scope = models.CharField(max_length=40)
    subject_hash = models.CharField(max_length=64)
    window_start = models.DateTimeField()
    count = models.PositiveIntegerField(default=0)
    expires_at = models.DateTimeField(db_index=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["scope", "subject_hash", "window_start"], name="rate_limit_bucket_unique"
            )
        ]

    def __str__(self) -> str:
        return f"{self.scope} · {self.window_start.isoformat()}"
