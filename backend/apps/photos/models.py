from django.conf import settings
from django.db import models
from ..albums.models import Album

class Photo(models.Model):
    name = models.CharField(max_length=100, unique=True)
    author = models.CharField(max_length=100, unique=False)
    featured = models.BooleanField(default=False)
    url = models.URLField(max_length=200, unique=False)
    album = models.ForeignKey(Album, on_delete=models.CASCADE, related_name="photos")
    favorited_by = models.ManyToManyField(
        settings.AUTH_USER_MODEL, related_name="favorite_photos", blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} (Album: {self.album.name})"

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "author": self.author,
            "featured": self.featured,
            "url": self.url,
            "album_id": self.album.id,
            "created_at": self.created_at.isoformat(), # Include for consistency with serializer
            "updated_at": self.updated_at.isoformat(), # Include for consistency with serializer
        }

    class Meta:
        db_table = "photos"
        ordering = ["-created_at"]