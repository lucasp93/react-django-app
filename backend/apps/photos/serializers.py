from rest_framework import serializers
from ..photos.models import Photo

class PhotoSerializer(serializers.ModelSerializer):
    is_favorite = serializers.SerializerMethodField()

    class Meta:
        model = Photo
        fields = ["id", "name", "author", "featured", "cover", "url", "album", "is_favorite", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]
        # No validator for one cover per album: choosing another one replaces it (Photo.save).
        validators = []

    def validate(self, attrs):
        photo = self.instance
        stays = photo and attrs.get("album", photo.album) == photo.album
        if stays and photo.cover and attrs.get("cover") is False:
            raise serializers.ValidationError({"cover": "To change the cover, set it on another photo of the album."})
        return attrs

    def get_is_favorite(self, photo) -> bool:
        # Annotated by PhotoViewSet.get_queryset; a just-created photo has no favorites.
        return getattr(photo, "is_favorite", False)


class PhotoFilterSerializer(serializers.Serializer):
    album_id = serializers.IntegerField(required=False)
    featured = serializers.BooleanField(required=False)
