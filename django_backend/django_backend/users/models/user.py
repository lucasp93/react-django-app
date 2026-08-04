from django.db import models

class User(models.Model):
    ROLE_CHOICES = [
        ("admin", "Admin"),
        ("editor", "Editor"),
        ("user", "User"),
    ]

    username = models.CharField(max_length=100, unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default="user")
    email = models.EmailField(unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.username} ({self.role})"

    def to_dict(self):
        return {
            "id": self.id,
            "username": self.username,
            "role": self.role,
            "email": self.email,
            "created_at": self.created_at.isoformat(), # Include for consistency with serializer
            "updated_at": self.updated_at.isoformat(), # Include for consistency with serializer
        }

    class Meta:
        db_table = "users"
        ordering = ["-created_at"]