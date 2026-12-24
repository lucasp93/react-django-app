"""
The settings that admins change in the website, without a deployment. They are one row
of the `app_settings` table. The defaults are those of frontend/src/constants/app.constant.ts.
"""

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from ..albums.models import Album
from ..orders.pricing import CURRENCY_SYMBOL
from ..users.models import User

SETTINGS_ID = 1


def default_order_statuses():
    return [
        {"value": "completed", "color": "#00b894"},
        {"value": "pending", "color": "#f2a600"},
        {"value": "cancelled", "color": "#ec4647"},
    ]


def default_album_types():
    spanish = {"wedding": "Boda", "birthday": "Cumpleaños", "family": "Familia"}
    return [{"value": value, "labels": {"en": label, "es": spanish[value]}} for value, label in Album.EVENT_CHOICES]


def default_roles():
    spanish = {"admin": "Administrador", "editor": "Editor", "user": "Usuario"}
    return [{"value": value, "labels": {"en": label, "es": spanish[value]}} for value, label in User.ROLE_CHOICES]


def _between(low, high):
    return [MinValueValidator(low), MaxValueValidator(high)]


class AppSettings(models.Model):
    # Orders
    max_new_codes = models.PositiveSmallIntegerField(default=50, validators=_between(1, 500))
    currency_symbol = models.CharField(max_length=5, default=CURRENCY_SYMBOL)
    order_statuses = models.JSONField(default=default_order_statuses)
    max_quantity = models.PositiveSmallIntegerField(default=99, validators=_between(1, 999))
    # Albums
    max_featured_photos = models.PositiveSmallIntegerField(default=10, validators=_between(1, 100))
    album_types = models.JSONField(default=default_album_types)
    # Users
    roles = models.JSONField(default=default_roles)
    about_me_photo_url = models.URLField(max_length=500, default="https://picsum.photos/id/125/1200/800.jpg")
    # Contact: what the website shows. The inbox of the contact form is CONTACT_EMAIL, in .env.
    contact_phone = models.CharField(max_length=30, default="+1 555 012 3456")
    contact_email = models.EmailField(default="hello@example.com")
    contact_address = models.CharField(max_length=200, default="123 Sample Street, Springfield")

    # Social networks of the footer and the chatbot. An empty one is not shown.
    instagram_url = models.URLField(max_length=200, blank=True, default="https://www.instagram.com")
    twitter_url = models.URLField(max_length=200, blank=True, default="https://www.twitter.com")
    linkedin_url = models.URLField(max_length=200, blank=True, default="https://www.linkedin.com")

    class Meta:
        db_table = "app_settings"

    @classmethod
    def load(cls):
        """The saved settings, or the defaults while there is no row. Reading never writes."""
        return cls.objects.filter(pk=SETTINGS_ID).first() or cls(pk=SETTINGS_ID)

    def label(self, field, value, language="en"):
        """The name of an album type or role, or the value itself if it is not listed."""
        return next((item["labels"][language] for item in getattr(self, field) if item["value"] == value), value)

    def social_links(self):
        links = {"Instagram": self.instagram_url, "Twitter": self.twitter_url, "LinkedIn": self.linkedin_url}
        return {name: url for name, url in links.items() if url}

    def values_of(self, field):
        return [item["value"] for item in getattr(self, field)]
