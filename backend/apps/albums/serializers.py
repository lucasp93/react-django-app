from rest_framework import serializers
from ..albums.models import Album

class AlbumSerializer(serializers.ModelSerializer):
    class Meta:
        model = Album
        fields = ["id", "name", "event", "author", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate(self, data):
        valid_album = [choice[0] for choice in Album.EVENT_CHOICES]
        if 'album' in data and data['album'] not in valid_album:
            raise serializers.ValidationError({"album": f"Invalid album. Must be one of: {', '.join(valid_album)}"})
        return data


class AlbumFilterSerializer(serializers.Serializer):
    event = serializers.CharField(required=False, allow_blank=True)
