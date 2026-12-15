from rest_framework import serializers
from ..photos.models import Photo

class PhotoSerializer(serializers.ModelSerializer):
    is_favorite = serializers.SerializerMethodField()

    class Meta:
        model = Photo
        fields = ["id", "name", "author", "featured", "url", "album", "is_favorite", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_is_favorite(self, photo) -> bool:
        # Annotated by PhotoViewSet.get_queryset; a just-created photo has no favorites.
        return getattr(photo, "is_favorite", False)


class PhotoFilterSerializer(serializers.Serializer):
    album_id = serializers.IntegerField(required=False)
    featured = serializers.BooleanField(required=False)
