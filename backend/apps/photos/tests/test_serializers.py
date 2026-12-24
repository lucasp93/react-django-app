import pytest

from apps.photos.serializers import PhotoSerializer

pytestmark = pytest.mark.django_db


@pytest.fixture
def valid(make_album):
    return {"name": "Beach", "author": "Ann", "url": "https://example.com/a.jpg", "album": make_album().pk}


def test_serializes_every_field(make_photo):
    photo = make_photo(name="Beach", featured=True)
    data = PhotoSerializer(photo).data
    assert set(data) == {
        "id", "name", "author", "featured", "cover", "url", "album", "is_favorite", "created_at", "updated_at",
    }
    assert (data["id"], data["name"], data["featured"], data["album"]) == (photo.pk, "Beach", True, photo.album.pk)


def test_is_favorite_defaults_to_false(make_photo):
    assert PhotoSerializer(make_photo()).data["is_favorite"] is False


@pytest.mark.parametrize("value", [True, False])
def test_is_favorite_uses_the_annotation(make_photo, value):
    photo = make_photo()
    photo.is_favorite = value
    assert PhotoSerializer(photo).data["is_favorite"] is value


def test_creates_a_photo(valid):
    serializer = PhotoSerializer(data={**valid, "featured": True})
    assert serializer.is_valid(), serializer.errors
    photo = serializer.save()
    assert (photo.name, photo.featured, photo.album.pk) == ("Beach", True, valid["album"])


def test_featured_is_optional(valid):
    serializer = PhotoSerializer(data=valid)
    assert serializer.is_valid(), serializer.errors
    assert serializer.save().featured is False


@pytest.mark.parametrize("field", ["name", "author", "url", "album"])
def test_required_fields(valid, field):
    del valid[field]
    serializer = PhotoSerializer(data=valid)
    assert not serializer.is_valid()
    assert serializer.errors[field][0].code == "required"


@pytest.mark.parametrize(
    "field, value, code",
    [
        ("name", "", "blank"),
        ("name", "x" * 101, "max_length"),
        ("author", "", "blank"),
        ("author", "x" * 101, "max_length"),
        ("url", "not a url", "invalid"),
        ("url", "javascript:alert(1)", "invalid"),
        ("url", "https://example.com/" + "x" * 181, "max_length"),
        ("album", 999999, "does_not_exist"),
        ("album", None, "null"),
        ("album", "abc", "incorrect_type"),
        ("featured", "maybe", "invalid"),
    ],
)
def test_rejects_invalid_values(valid, field, value, code):
    serializer = PhotoSerializer(data={**valid, field: value})
    assert not serializer.is_valid()
    assert serializer.errors[field][0].code == code


def test_rejects_a_duplicate_name(valid, make_photo):
    make_photo(name="Beach")
    serializer = PhotoSerializer(data=valid)
    assert not serializer.is_valid()
    assert serializer.errors["name"][0].code == "unique"


def test_partial_update_with_the_album(valid, make_photo):
    serializer = PhotoSerializer(make_photo(), data={"album": valid["album"]}, partial=True)
    assert serializer.is_valid(), serializer.errors
    assert serializer.save().album.pk == valid["album"]


def test_client_cannot_set_read_only_fields(valid):
    serializer = PhotoSerializer(
        data={**valid, "id": 999, "is_favorite": True, "created_at": "2001-01-01T00:00:00Z"}
    )
    assert serializer.is_valid(), serializer.errors
    photo = serializer.save()
    assert photo.pk != 999
    assert photo.created_at.year != 2001
    assert not photo.favorited_by.exists()
