import pytest
from rest_framework.exceptions import ValidationError

from apps.albums.serializers import AlbumSerializer

pytestmark = pytest.mark.django_db

VALID = {"name": "Summer", "event": "wedding", "author": "Ann"}


def test_serializes_every_field(make_album):
    album = make_album(**VALID)
    data = AlbumSerializer(album).data
    assert set(data) == {"id", "name", "event", "author", "created_at", "updated_at"}
    assert {key: data[key] for key in VALID} == VALID
    assert data["id"] == album.pk


def test_creates_an_album():
    serializer = AlbumSerializer(data=VALID)
    assert serializer.is_valid(), serializer.errors
    album = serializer.save()
    assert (album.name, album.event, album.author) == ("Summer", "wedding", "Ann")


@pytest.mark.parametrize("field", ["name", "event", "author"])
def test_required_fields(field):
    serializer = AlbumSerializer(data={key: value for key, value in VALID.items() if key != field})
    assert not serializer.is_valid()
    assert list(serializer.errors) == [field]
    assert serializer.errors[field][0].code == "required"


@pytest.mark.parametrize(
    "field, value, code",
    [
        ("name", "", "blank"),
        ("name", "   ", "blank"),
        ("name", "x" * 101, "max_length"),
        ("author", "", "blank"),
        ("author", "x" * 101, "max_length"),
        ("event", "funeral", "invalid_choice"),
        ("event", "Wedding", "invalid_choice"),
    ],
)
def test_rejects_invalid_values(field, value, code):
    serializer = AlbumSerializer(data={**VALID, field: value})
    assert not serializer.is_valid()
    assert serializer.errors[field][0].code == code


def test_rejects_a_duplicate_name(make_album):
    make_album(name="Summer")
    serializer = AlbumSerializer(data=VALID)
    assert not serializer.is_valid()
    assert serializer.errors["name"][0].code == "unique"


def test_can_keep_its_own_name(make_album):
    serializer = AlbumSerializer(make_album(name="Summer"), data=VALID)
    assert serializer.is_valid(), serializer.errors


def test_partial_update(make_album):
    serializer = AlbumSerializer(make_album(name="Summer"), data={"author": "Bea"}, partial=True)
    assert serializer.is_valid(), serializer.errors
    album = serializer.save()
    assert (album.name, album.author) == ("Summer", "Bea")


def test_ignores_read_only_fields():
    serializer = AlbumSerializer(
        data={**VALID, "id": 999, "created_at": "2001-01-01T00:00:00Z", "updated_at": "2001-01-01T00:00:00Z"}
    )
    assert serializer.is_valid(), serializer.errors
    album = serializer.save()
    assert album.pk != 999
    assert album.created_at.year != 2001
    assert album.updated_at.year != 2001


def test_validate_rejects_an_unknown_album_type():
    with pytest.raises(ValidationError, match="Invalid album"):
        AlbumSerializer().validate({"album": "funeral"})
