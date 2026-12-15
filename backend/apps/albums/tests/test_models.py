from datetime import timedelta

import pytest
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.db import IntegrityError
from django.utils import timezone

from apps.albums.models import Album

pytestmark = pytest.mark.django_db


def test_migrations_are_up_to_date():
    call_command("makemigrations", "albums", check=True, dry_run=True, verbosity=0)


def test_table_name():
    assert Album._meta.db_table == "albums"


def test_str(make_album):
    assert str(make_album(name="Summer", event="wedding")) == "Summer (wedding)"


@pytest.mark.parametrize("event", ["wedding", "birthday", "family"])
def test_accepts_every_event(event):
    Album(name="Summer", event=event, author="Ann").full_clean()


@pytest.mark.parametrize(
    "field, value",
    [
        ("name", ""),
        ("name", "x" * 101),
        ("author", ""),
        ("author", "x" * 101),
        ("event", ""),
        ("event", "funeral"),
    ],
)
def test_rejects_invalid_fields(field, value):
    album = Album(**{"name": "Summer", "event": "family", "author": "Ann", field: value})
    with pytest.raises(ValidationError) as error:
        album.full_clean()
    assert list(error.value.message_dict) == [field]


def test_accepts_the_longest_name_and_author():
    Album(name="x" * 100, event="family", author="x" * 100).full_clean()


def test_name_is_unique(make_album):
    make_album(name="Summer")
    with pytest.raises(IntegrityError):
        make_album(name="Summer")


def test_event_and_author_can_repeat(make_album):
    make_album(event="family", author="Ann")
    make_album(event="family", author="Ann")
    assert Album.objects.count() == 2


def test_timestamps(make_album):
    album = make_album()
    past = timezone.now() - timedelta(days=1)
    Album.objects.filter(pk=album.pk).update(created_at=past, updated_at=past)
    album.refresh_from_db()
    album.save()
    album.refresh_from_db()
    assert album.created_at == past
    assert album.updated_at > past


def test_newest_first(make_album):
    older, newer = make_album(), make_album()
    Album.objects.filter(pk=older.pk).update(created_at=timezone.now() - timedelta(days=1))
    assert list(Album.objects.all()) == [newer, older]


def test_to_dict(make_album):
    album = make_album(name="Summer", event="wedding", author="Bea")
    assert album.to_dict() == {
        "id": album.pk,
        "name": "Summer",
        "event": "wedding",
        "author": "Bea",
        "created_at": album.created_at.isoformat(),
        "updated_at": album.updated_at.isoformat(),
    }
