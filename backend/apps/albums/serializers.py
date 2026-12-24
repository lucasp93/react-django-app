from rest_framework import serializers
from ..albums.models import Album
from ..app_settings.models import AppSettings

class AlbumSerializer(serializers.ModelSerializer):
    class Meta:
        model = Album
        fields = ["id", "name", "event", "author", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_event(self, value):
        if value not in AppSettings.load().values_of("album_types"):
            raise serializers.ValidationError(f'"{value}" is not a valid choice.', code="invalid_choice")
        return value


class AlbumFilterSerializer(serializers.Serializer):
    event = serializers.CharField(required=False, allow_blank=True)
