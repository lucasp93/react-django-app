from datetime import timedelta

import pytest
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.db import IntegrityError
from django.utils import timezone

from apps.photos.models import Photo

pytestmark = pytest.mark.django_db


def test_migrations_are_up_to_date():
    call_command("makemigrations", "photos", check=True, dry_run=True, verbosity=0)


def test_table_name():
    assert Photo._meta.db_table == "photos"


def test_str(make_album, make_photo):
    photo = make_photo(name="Beach", album=make_album(name="Summer"))
    assert str(photo) == "Beach (Album: Summer)"


def test_is_not_featured_by_default(make_photo):
    assert make_photo().featured is False


@pytest.mark.parametrize(
    "field, value",
    [
        ("name", ""),
        ("name", "x" * 101),
        ("author", ""),
        ("author", "x" * 101),
        ("url", ""),
        ("url", "not a url"),
        ("url", "https://example.com/" + "x" * 181),
    ],
)
def test_rejects_invalid_fields(make_album, field, value):
    values = {"name": "Beach", "author": "Ann", "url": "https://example.com/a.jpg", field: value}
    with pytest.raises(ValidationError) as error:
        Photo(album=make_album(), **values).full_clean()
    assert list(error.value.message_dict) == [field]


def test_name_is_unique(make_photo):
    make_photo(name="Beach")
    with pytest.raises(IntegrityError):
        make_photo(name="Beach")


def test_url_and_author_can_repeat(make_photo):
    make_photo(url="https://example.com/a.jpg", author="Ann")
    make_photo(url="https://example.com/a.jpg", author="Ann")
    assert Photo.objects.count() == 2


def test_album_is_required():
    with pytest.raises(IntegrityError):
        Photo.objects.create(name="Beach", author="Ann", url="https://example.com/a.jpg")


def test_belongs_to_an_album(make_album, make_photo):
    album = make_album()
    photo = make_photo(album=album)
    assert list(album.photos.all()) == [photo]


def test_is_deleted_with_its_album(make_photo):
    make_photo().album.delete()
    assert not Photo.objects.exists()


def test_favorites_work_from_both_sides(make_photo, member):
    photo = make_photo()
    photo.favorited_by.add(member)
    assert list(member.favorite_photos.all()) == [photo]


def test_deleting_a_user_keeps_the_photo(make_photo, member):
    photo = make_photo()
    photo.favorited_by.add(member)
    member.delete()
    assert Photo.objects.get() == photo
    assert not photo.favorited_by.exists()


def test_timestamps(make_photo):
    photo = make_photo()
    past = timezone.now() - timedelta(days=1)
    Photo.objects.filter(pk=photo.pk).update(created_at=past, updated_at=past)
    photo.refresh_from_db()
    photo.save()
    photo.refresh_from_db()
    assert photo.created_at == past
    assert photo.updated_at > past


def test_newest_first(make_photo):
    older, newer = make_photo(), make_photo()
    Photo.objects.filter(pk=older.pk).update(created_at=timezone.now() - timedelta(days=1))
    assert list(Photo.objects.all()) == [newer, older]


def test_to_dict(make_photo):
    photo = make_photo(name="Beach", author="Bea", featured=True, url="https://example.com/b.jpg")
    assert photo.to_dict() == {
        "id": photo.pk,
        "name": "Beach",
        "author": "Bea",
        "featured": True,
        "cover": True,
        "url": "https://example.com/b.jpg",
        "album_id": photo.album.pk,
        "created_at": photo.created_at.isoformat(),
        "updated_at": photo.updated_at.isoformat(),
    }
