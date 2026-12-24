from importlib import import_module

import pytest
from django.apps import apps

from apps.photos.models import Photo

pytestmark = pytest.mark.django_db

URL = "/api/photos/"


def covers(album):
    return list(Photo.objects.filter(album=album, cover=True).values_list("pk", flat=True))


def test_the_first_photo_of_an_album_is_its_cover(api, admin, make_album):
    api.force_authenticate(admin)
    album = make_album()
    data = {"name": "A", "author": "Ann", "album": album.pk, "url": "https://x.io/a.jpg"}
    first = api.post(URL, data).json()
    second = api.post(URL, {**data, "name": "B"}).json()
    assert (first["cover"], second["cover"]) == (True, False)


@pytest.mark.parametrize("method", ["create", "update"])
def test_choosing_a_cover_replaces_the_previous_one(api, admin, make_album, make_photo, method):
    api.force_authenticate(admin)
    album = make_album()
    make_photo(album=album)
    if method == "create":
        data = {"name": "New", "author": "Ann", "album": album.pk, "url": "https://x.io/n.jpg", "cover": True}
        response = api.post(URL, data)
    else:
        response = api.patch(f"{URL}{make_photo(album=album).pk}/", {"cover": True})
    assert response.status_code in (200, 201), response.json()
    assert covers(album) == [response.json()["id"]]


def test_the_cover_cannot_be_unset(api, admin, make_photo):
    api.force_authenticate(admin)
    photo = make_photo()
    response = api.patch(f"{URL}{photo.pk}/", {"cover": False})
    assert response.status_code == 400
    assert "cover" in response.json()
    assert covers(photo.album) == [photo.pk]


def test_changing_other_fields_keeps_the_cover(api, admin, make_photo):
    api.force_authenticate(admin)
    photo = make_photo()
    assert api.patch(f"{URL}{photo.pk}/", {"featured": True}).json()["cover"] is True


def test_a_moved_cover_does_not_take_over_the_other_album(api, admin, make_album, make_photo):
    api.force_authenticate(admin)
    source, target = make_album(), make_album()
    moving, staying = make_photo(album=source), make_photo(album=source)
    kept = make_photo(album=target)
    # The edit form sends the cover as it was.
    response = api.patch(f"{URL}{moving.pk}/", {"album": target.pk, "cover": True})
    assert response.status_code == 200
    assert (covers(source), covers(target)) == ([staying.pk], [kept.pk])


def test_a_photo_moved_to_an_empty_album_is_its_cover(make_album, make_photo):
    photo, target = make_photo(), make_album()
    photo.album = target
    photo.save()
    assert covers(target) == [photo.pk]


@pytest.mark.parametrize("bulk", [False, True])
def test_deleting_the_cover_passes_it_to_the_oldest_photo(make_album, make_photo, bulk):
    album = make_album()
    first, second, _ = [make_photo(album=album) for _ in range(3)]
    Photo.objects.filter(pk=first.pk).delete() if bulk else first.delete()
    assert covers(album) == [second.pk]


def test_an_album_with_photos_can_be_deleted(make_photo):
    photo = make_photo()
    make_photo(album=photo.album)
    photo.album.delete()
    assert not Photo.objects.exists()


def test_migration_keeps_the_pictures_the_site_showed(make_album, make_photo):
    plain, highlighted = make_album(), make_album()
    first = make_photo(album=plain)
    make_photo(album=plain)
    make_photo(album=highlighted)
    featured = make_photo(album=highlighted, featured=True)
    Photo.objects.update(cover=False)
    import_module("apps.photos.migrations.0004_set_covers").set_covers(apps, None)
    assert (covers(plain), covers(highlighted)) == ([first.pk], [featured.pk])
