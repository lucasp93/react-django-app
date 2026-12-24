from django.conf import settings
from django.db import models, transaction
from django.db.models.signals import post_delete
from django.dispatch import receiver
from ..albums.models import Album

class Photo(models.Model):
    name = models.CharField(max_length=100, unique=True)
    author = models.CharField(max_length=100, unique=False)
    # Shown in the carousel of the home page.
    featured = models.BooleanField(default=False)
    # The picture of its album. An album with photos has exactly one: see save().
    cover = models.BooleanField(default=False)
    url = models.URLField(max_length=200, unique=False)
    album = models.ForeignKey(Album, on_delete=models.CASCADE, related_name="photos")
    favorited_by = models.ManyToManyField(
        settings.AUTH_USER_MODEL, related_name="favorite_photos", blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        """
        Keeps one cover in each album: the first photo of an album becomes it, choosing another
        one replaces it, and a cover that moves to another album does not take over that one.
        """
        with transaction.atomic():
            previous = Photo.objects.filter(pk=self.pk).values("album_id", "cover").first() if self.pk else None
            old_album = previous["album_id"] if previous else None
            # Simultaneous changes to the covers of an album take turns.
            list(Album.objects.select_for_update(no_key=True).filter(pk__in=[old_album, self.album_id]).order_by("pk"))
            moved_cover = bool(previous and previous["cover"] and old_album != self.album_id)
            if moved_cover:
                self.cover = False
            others = Photo.objects.filter(album_id=self.album_id).exclude(pk=self.pk)
            if self.cover:
                others.filter(cover=True).update(cover=False)
            elif not others.filter(cover=True).exists():
                self.cover = True
            if kwargs.get("update_fields") is not None:
                kwargs["update_fields"] = {*kwargs["update_fields"], "cover"}
            super().save(*args, **kwargs)
            if moved_cover:
                Photo.ensure_cover(old_album)

    @classmethod
    def ensure_cover(cls, album_id):
        """Gives the oldest photo of an album the cover, if no photo has it."""
        photos = cls.objects.filter(album_id=album_id)
        if not photos.filter(cover=True).exists():
            oldest = photos.order_by("id").values_list("pk", flat=True).first()
            cls.objects.filter(pk=oldest).update(cover=True)

    def __str__(self):
        return f"{self.name} (Album: {self.album.name})"

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "author": self.author,
            "featured": self.featured,
            "cover": self.cover,
            "url": self.url,
            "album_id": self.album.id,
            "created_at": self.created_at.isoformat(), # Include for consistency with serializer
            "updated_at": self.updated_at.isoformat(), # Include for consistency with serializer
        }

    class Meta:
        db_table = "photos"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["album"], condition=models.Q(cover=True), name="one_cover_per_album"),
        ]


# A signal and not delete(), which is not called when several photos are deleted at once.
@receiver(post_delete, sender=Photo)
def replace_deleted_cover(sender, instance, **kwargs):
    if instance.cover:
        Photo.ensure_cover(instance.album_id)