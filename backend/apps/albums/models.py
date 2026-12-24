from django.db import models

class Album(models.Model):
    # The initial types of session. Admins change them in the settings (apps.app_settings).
    EVENT_CHOICES = [
        ("wedding", "Wedding"),
        ("birthday", "Birthday"),
        ("family", "Family"),
    ]

    name = models.CharField(max_length=100, unique=True)
    event = models.CharField(max_length=20, unique=False)
    author = models.CharField(max_length=100, unique=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} ({self.event})"

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "event": self.event,
            "author": self.author,
            "created_at": self.created_at.isoformat(), # Include for consistency with serializer
            "updated_at": self.updated_at.isoformat(), # Include for consistency with serializer
        }

    class Meta:
        db_table = "albums"
        ordering = ["-created_at"]