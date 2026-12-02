from django.contrib import admin
from django.urls import include, path

from apps.core.views import health

urlpatterns = [
    path("api/health/", health, name="health"),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/spike/", include("apps.spike.urls")),  # Temporary (spec 001).
    path("admin/", admin.site.urls),
]
