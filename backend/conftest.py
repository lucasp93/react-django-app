"""Fixtures shared by the tests of every app."""

from itertools import count

import pytest
from django.core.cache import cache
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from apps.albums.models import Album
from apps.discounts.models import DiscountCode
from apps.orders.models import Order, OrderItem
from apps.photos.models import Photo
from apps.users.models import User

PASSWORD = "c0rrect-horse-battery"


@pytest.fixture(autouse=True)
def isolated_settings(settings):
    """The tests must not depend on the developer's .env, nor share throttle counters."""
    settings.CONTACT_EMAIL = "photographer@example.com"
    settings.DEFAULT_FROM_EMAIL = "site@example.com"
    settings.FRONTEND_URL = "https://studio.example.com"
    settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def password():
    return PASSWORD


@pytest.fixture
def make_user(db):
    numbers = count(1)

    def make(role="user", **fields):
        name = f"{role}{next(numbers)}"
        values = {"username": name, "email": f"{name}@example.com", "password": PASSWORD, **fields}
        return User.objects.create_user(role=role, **values)

    return make


@pytest.fixture
def make_album(db):
    numbers = count(1)

    def make(**fields):
        values = {"name": f"Album {next(numbers)}", "event": "family", "author": "Ann", **fields}
        return Album.objects.create(**values)

    return make


@pytest.fixture
def make_photo(make_album):
    numbers = count(1)

    def make(**fields):
        number = next(numbers)
        values = {
            "name": f"Photo {number}",
            "author": "Ann",
            "url": f"https://example.com/{number}.jpg",
            **fields,
        }
        if "album" not in values:
            values["album"] = make_album()
        return Photo.objects.create(**values)

    return make


@pytest.fixture
def make_order(db):
    def make(items=(), created_at=None, **fields):
        """`items` are dicts with the OrderItem fields to override."""
        values = {
            "first_name": "Carla",
            "last_name": "Diaz",
            "email": "carla@example.com",
            "phone": "555 1234",
            "total": "21.00",
            **fields,
        }
        order = Order.objects.create(**values)
        for item in items:
            item_values = {
                "photo_name": "Beach",
                "photo_url": "https://example.com/beach.jpg",
                "size": "4x6",
                "unit_price": "3.00",
                "quantity": 1,
                **item,
            }
            OrderItem.objects.create(order=order, **item_values)
        if created_at:
            # auto_now_add ignores the value given to create().
            Order.objects.filter(pk=order.pk).update(created_at=created_at)
        order.refresh_from_db()
        return order

    return make


@pytest.fixture
def make_code(db):
    def make(**fields):
        return DiscountCode.create_random(**{"percentage": 30, **fields})

    return make


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def client_for(db):
    def make(user, **options):
        client = APIClient(**options)
        token, _ = Token.objects.get_or_create(user=user)
        client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        return client

    return make


@pytest.fixture
def member(make_user):
    return make_user()


@pytest.fixture
def editor(make_user):
    return make_user("editor")


@pytest.fixture
def admin(make_user):
    return make_user("admin")


# Not called admin_client: pytest-django already has a fixture with that name.
@pytest.fixture
def as_member(client_for, member):
    return client_for(member)


@pytest.fixture
def as_editor(client_for, editor):
    return client_for(editor)


@pytest.fixture
def as_admin(client_for, admin):
    return client_for(admin)
