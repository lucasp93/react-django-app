"""The contact app has no models, so there is no test_models.py."""

from datetime import date

import pytest

from apps.albums.models import Album
from apps.contact.serializers import ContactSerializer

VALID = {"name": "Ann Client", "email": "ann@example.com", "event": "wedding", "message": "Hello!"}


def test_minimum_data():
    serializer = ContactSerializer(data=VALID)
    assert serializer.is_valid(), serializer.errors
    assert serializer.validated_data == VALID


def test_optional_fields():
    serializer = ContactSerializer(data={**VALID, "phone": "555 1234", "date": "2027-05-20"})
    assert serializer.is_valid(), serializer.errors
    assert serializer.validated_data["phone"] == "555 1234"
    assert serializer.validated_data["date"] == date(2027, 5, 20)


def test_phone_can_be_blank():
    assert ContactSerializer(data={**VALID, "phone": ""}).is_valid()


def test_offers_every_album_event_and_other():
    assert ContactSerializer.EVENT_CHOICES == [*Album.EVENT_CHOICES, ("other", "Other")]


@pytest.mark.parametrize("event", ["wedding", "birthday", "family", "other"])
def test_accepts_every_event(event):
    assert ContactSerializer(data={**VALID, "event": event}).is_valid()


@pytest.mark.parametrize("field", ["name", "email", "event", "message"])
def test_required_fields(field):
    serializer = ContactSerializer(data={key: value for key, value in VALID.items() if key != field})
    assert not serializer.is_valid()
    assert list(serializer.errors) == [field]


@pytest.mark.parametrize(
    "field, value, code",
    [
        ("name", "", "blank"),
        ("name", "x" * 101, "max_length"),
        ("email", "nope", "invalid"),
        ("phone", "1" * 31, "max_length"),
        ("event", "x", "invalid_choice"),
        ("date", "soon", "invalid"),
        ("date", "2027-02-30", "invalid"),
        ("message", " ", "blank"),
        ("message", "x" * 5001, "max_length"),
    ],
)
def test_rejects_invalid_values(field, value, code):
    serializer = ContactSerializer(data={**VALID, field: value})
    assert not serializer.is_valid()
    assert serializer.errors[field][0].code == code


@pytest.mark.parametrize("field, length", [("name", 100), ("phone", 30), ("message", 5000)])
def test_accepts_the_longest_values(field, length):
    assert ContactSerializer(data={**VALID, field: "x" * length}).is_valid()


@pytest.mark.parametrize("name", ["Ann\r\nBcc: victim", "Ann\nBcc:   victim", "  Ann\tBcc: victim "])
def test_name_becomes_a_single_line(name):
    serializer = ContactSerializer(data={**VALID, "name": name})
    assert serializer.is_valid(), serializer.errors
    assert serializer.validated_data["name"] == "Ann Bcc: victim"
