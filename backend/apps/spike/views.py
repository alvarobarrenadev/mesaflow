from django.db import IntegrityError, transaction
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.exceptions import ApiError

from .models import SpikeNote


class SpikeNoteSerializer(serializers.ModelSerializer):
    class Meta:
        model = SpikeNote
        fields = ["id", "resource", "text", "start_at", "end_at", "created_at"]
        read_only_fields = ["id", "created_at"]

    def validate(self, attrs):
        if attrs["start_at"] >= attrs["end_at"]:
            raise serializers.ValidationError({"end_at": ["Debe ser posterior al inicio."]})
        return attrs


@method_decorator(never_cache, name="dispatch")
class SpikeNoteView(APIView):
    """Temporary private write endpoint (authenticated + CSRF via SessionAuthentication)."""

    def get(self, request):
        notes = SpikeNote.objects.all()[:20]
        return Response(SpikeNoteSerializer(notes, many=True).data)

    def post(self, request):
        serializer = SpikeNoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                note = serializer.save(created_by=request.user)
        except IntegrityError as exc:
            if "spike_note_no_overlap" in str(exc):
                raise ApiError("booking_conflict", "El intervalo se solapa.", 409) from exc
            raise
        return Response(SpikeNoteSerializer(note).data, status=201)
