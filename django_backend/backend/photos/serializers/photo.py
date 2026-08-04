from rest_framework import serializers
from ..models.photo import Photo
from ...albums.models.album import Album

class PhotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Photo
        fields = ["id", "name", "author", "featured", "url", "album", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate(self, data):
        #valid_album = [choice[0] for choice in Album.EVENT_CHOICES]
        #if 'album' in data and data['album'] not in valid_album:
        #    raise serializers.ValidationError({"album": f"Invalid album. Must be one of: {', '.join(valid_album)}"})
        #return data
        album = data.get('album', [])
        if not album:
            raise serializers.ValidationError({"album": "Invalid album. Must be one of: wedding, birthday, family"})
        return data