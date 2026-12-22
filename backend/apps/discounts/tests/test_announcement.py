from importlib import import_module

import pytest
from django.apps import apps

from apps.discounts.models import Announcement

pytestmark = pytest.mark.django_db

URL = "/api/announcements/"


def body(**fields):
    return {"type": "discounts", "text": "Use **ABCD-2345**", "translation": "Usa **ABCD-2345**", **fields}


def test_the_migration_keeps_the_announcements_of_the_site(api):
    items = api.get(URL).json()
    assert [item["type"] for item in items] == ["discounts", "info", "partnership"]
    assert all(item["text"] and item["translation"] for item in items)


def test_the_migration_puts_the_admins_own_announcement_last_and_drops_an_empty_one():
    Announcement.objects.all().delete()
    Announcement.objects.create(text="Written before")
    Announcement.objects.create(text="")
    import_module("apps.discounts.migrations.0005_seed_announcements").seed(apps, None)
    texts = list(Announcement.objects.values_list("text", flat=True))
    assert len(texts) == 4 and texts[-1] == "Written before"


def test_admins_create_change_and_delete(api, as_admin):
    Announcement.objects.all().delete()
    created = as_admin.post(URL, body(), format="json")
    assert created.status_code == 201
    detail = f"{URL}{created.json()['id']}/"
    assert api.get(URL).json() == [created.json()]
    changed = as_admin.put(detail, body(type="info", translation=""), format="json")
    assert (changed.status_code, changed.json()["type"], changed.json()["translation"]) == (200, "info", "")
    assert as_admin.delete(detail).status_code == 204
    assert api.get(URL).json() == []


@pytest.mark.parametrize("client, status", [("api", 401), ("as_member", 403), ("as_editor", 403)])
def test_only_admins_write(request, client, status):
    client = request.getfixturevalue(client)
    detail = f"{URL}{Announcement.objects.first().pk}/"
    assert client.post(URL, body(), format="json").status_code == status
    assert client.put(detail, body(), format="json").status_code == status
    assert client.delete(detail).status_code == status


@pytest.mark.parametrize("fields", [
    {"type": "other"}, {"type": ""}, {"text": ""}, {"text": "x" * 201}, {"translation": "x" * 201},
])
def test_rejects_invalid_data(as_admin, fields):
    assert as_admin.post(URL, body(**fields), format="json").status_code == 400


def test_the_type_is_required(as_admin):
    assert as_admin.post(URL, {"text": "Hello"}, format="json").status_code == 400


class TestEnabled:
    def disable_first(self, as_admin):
        first = Announcement.objects.first()
        response = as_admin.patch(f"{URL}{first.pk}/", {"enabled": False}, format="json")
        assert response.status_code == 200
        return first

    def test_visitors_do_not_get_the_disabled_ones(self, api, as_admin):
        first = self.disable_first(as_admin)
        assert first.pk not in [item["id"] for item in api.get(URL).json()]
        assert api.get(f"{URL}{first.pk}/").status_code == 404

    def test_admins_get_all_unless_they_ask_for_the_enabled(self, as_admin):
        first = self.disable_first(as_admin)
        assert first.pk in [item["id"] for item in as_admin.get(URL).json()]
        assert first.pk not in [item["id"] for item in as_admin.get(URL, {"enabled": "true"}).json()]

    def test_editing_keeps_it_disabled(self, as_admin):
        first = self.disable_first(as_admin)
        response = as_admin.put(f"{URL}{first.pk}/", body(), format="json")
        assert response.json()["enabled"] is False

    def test_new_ones_are_enabled(self, as_admin):
        assert as_admin.post(URL, body(), format="json").json()["enabled"] is True
