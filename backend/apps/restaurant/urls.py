from django.urls import path

from . import views

urlpatterns = [
    path("public/restaurant/", views.PublicRestaurantView.as_view()),
    path("tables/", views.TableCollectionView.as_view()),
    path("tables/<int:pk>/", views.TableDetailView.as_view()),
    path("settings/", views.SettingsView.as_view()),
    path("hours/", views.HoursView.as_view()),
    path("closures/", views.ClosureCollectionView.as_view()),
    path("closures/<int:pk>/", views.ClosureDetailView.as_view()),
]
