from django.contrib import admin
from django.urls import include, path

from apps.core.views import health

urlpatterns = [
    path("api/health/", health, name="health"),
    path("api/auth/", include("apps.accounts.urls")),
    path("admin/", admin.site.urls),
]
