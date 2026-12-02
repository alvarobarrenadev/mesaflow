from django.urls import path

from .views import SpikeNoteView

urlpatterns = [path("notes/", SpikeNoteView.as_view(), name="spike-notes")]
