import pytest
from django.core import mail

from apps.app_settings.models import AppSettings

pytestmark = pytest.mark.django_db

URL = "/api/settings/"


@pytest.fixture
def as_boss(api, admin):
    api.force_authenticate(admin)
    return api


def option(value):
    return {"value": value, "labels": {"en": value.title(), "es": value.title()}}


def test_anyone_reads_the_defaults(api):
    data = api.get(URL).json()
    assert (data["max_quantity"], data["currency_symbol"]) == (99, "$")
    assert [item["value"] for item in data["album_types"]] == ["wedding", "birthday", "family"]


@pytest.mark.parametrize("role", [None, "user", "editor"])
def test_only_admins_change_them(api, make_user, role):
    if role:
        api.force_authenticate(make_user(role))
    assert api.patch(URL, {"max_quantity": 5}, format="json").status_code in (401, 403)
    assert AppSettings.load().max_quantity == 99


def test_changes_only_what_is_sent(as_boss):
    assert as_boss.patch(URL, {"currency_symbol": "€"}, format="json").status_code == 200
    saved = as_boss.get(URL).json()
    assert (saved["currency_symbol"], saved["max_new_codes"]) == ("€", 50)


@pytest.mark.parametrize("data", [
    {"max_quantity": 0},
    {"contact_email": "nope"},
    {"order_statuses": [{"value": "completed", "color": "#000000"}]},
    {"album_types": []},
    {"album_types": [option("other")]},
    {"album_types": [option("Big Day")]},
    {"album_types": [option("a"), option("a")]},
    {"album_types": [{"value": "a"}]},
    {"roles": [option("admin")]},
])
def test_rejects_invalid_values(as_boss, data):
    response = as_boss.patch(URL, data, format="json")
    assert response.status_code == 400
    assert list(response.json()) == list(data)


def test_keeps_the_types_and_roles_in_use(as_boss, make_album, make_user):
    make_album(event="family")
    make_user("editor")
    types = as_boss.patch(URL, {"album_types": [option("wedding")]}, format="json")
    roles = as_boss.patch(URL, {"roles": [option("admin"), option("user")]}, format="json")
    assert "used by 1 albums" in types.json()["album_types"][0]
    assert "used by 1 users" in roles.json()["roles"][0]


def test_a_new_type_and_role_can_be_used(as_boss, make_user):
    data = as_boss.get(URL).json()
    changes = {"album_types": [*data["album_types"], option("newborn")], "roles": [*data["roles"], option("guest")]}
    assert as_boss.patch(URL, changes, format="json").status_code == 200
    album = as_boss.post("/api/albums/", {"name": "Baby", "event": "newborn", "author": "Ann"})
    assert album.status_code == 201, album.json()
    user = make_user()
    assert as_boss.patch(f"/api/users/{user.pk}/", {"role": "guest"}).status_code == 200


def test_the_limits_and_currency_apply(as_boss, make_photo):
    as_boss.patch(URL, {"max_quantity": 2, "max_new_codes": 1, "currency_symbol": "€"}, format="json")
    order = {
        "first_name": "A", "last_name": "B", "email": "a@example.com", "phone": "555 1234",
        "items": [{"photo": make_photo().pk, "size": "4x6", "quantity": 3}],
    }
    assert as_boss.post("/api/orders/", order, format="json").status_code == 400
    codes = as_boss.post("/api/discount-codes/", {"percentage": 10, "max_uses": 1, "quantity": 2})
    assert codes.status_code == 400
    order["items"][0]["quantity"] = 2
    assert as_boss.post("/api/orders/", order, format="json").status_code == 201
    assert "Total: €6.00" in mail.outbox[0].body


def test_social_links_can_be_changed_or_hidden(as_boss):
    response = as_boss.patch(URL, {"instagram_url": "https://instagram.com/me", "twitter_url": ""}, format="json")
    assert response.status_code == 200
    assert list(AppSettings.load().social_links()) == ["Instagram", "LinkedIn"]


def test_counts_what_is_in_use(as_boss, make_album):
    make_album(event="family")
    make_album(event="family")
    assert as_boss.get(f"{URL}usage/").json() == {"album_types": {"family": 2}, "roles": {"admin": 1}}


@pytest.mark.parametrize("role", [None, "user"])
def test_only_admins_see_the_usage(api, make_user, role):
    if role:
        api.force_authenticate(make_user(role))
    assert api.get(f"{URL}usage/").status_code in (401, 403)


@pytest.mark.parametrize("field", ["album_types", "roles"])
def test_an_unused_one_stays_removed(as_boss, field):
    kept = [item for item in as_boss.get(URL).json()[field] if item["value"] not in ("wedding", "editor")]
    assert as_boss.patch(URL, {field: kept}, format="json").status_code == 200
    assert as_boss.get(URL).json()[field] == kept
