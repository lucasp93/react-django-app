import pytest

from apps.albums.models import Album
from apps.photos.models import Photo

pytestmark = pytest.mark.django_db

URL = "/api/albums/"
VALID = {"name": "Summer", "event": "wedding", "author": "Ann"}


def detail(album):
    return f"{URL}{album.pk}/"


class TestList:
    def test_is_public(self, api, make_album):
        album = make_album()
        response = api.get(URL)
        assert response.status_code == 200
        assert [item["id"] for item in response.json()] == [album.pk]

    def test_empty(self, api):
        assert api.get(URL).json() == []

    def test_oldest_first(self, api, make_album):
        albums = [make_album() for _ in range(3)]
        # An update moves a row in PostgreSQL, so this fails without an explicit order.
        albums[0].save()
        assert [item["id"] for item in api.get(URL).json()] == [album.pk for album in albums]

    @pytest.mark.parametrize("event", ["wedding", "birthday", "family"])
    def test_filters_by_event(self, api, make_album, event):
        albums = {name: make_album(event=name) for name in ("wedding", "birthday", "family")}
        assert [item["id"] for item in api.get(URL, {"event": event}).json()] == [albums[event].pk]

    def test_unknown_event_is_empty(self, api, make_album):
        make_album()
        assert api.get(URL, {"event": "funeral"}).json() == []

    def test_empty_event_returns_all(self, api, make_album):
        make_album()
        assert len(api.get(URL, {"event": ""}).json()) == 1

    def test_invalid_event_is_400(self, api):
        response = api.get(f"{URL}?event=%00")
        assert response.status_code == 400
        assert "event" in response.json()


class TestRetrieve:
    def test_is_public(self, api, make_album):
        album = make_album(name="Summer")
        response = api.get(detail(album))
        assert response.status_code == 200
        assert response.json()["name"] == "Summer"

    def test_unknown_is_404(self, api):
        assert api.get(f"{URL}999999/").status_code == 404


class TestPermissions:
    @pytest.mark.parametrize("client, status", [("api", 401), ("as_member", 403), ("as_editor", 403)])
    @pytest.mark.parametrize("method", ["post", "put", "patch", "delete"])
    def test_only_admins_write(self, request, make_album, client, status, method):
        album = make_album(name="Original")
        url = URL if method == "post" else detail(album)
        response = getattr(request.getfixturevalue(client), method)(url, VALID, format="json")
        assert response.status_code == status
        assert list(Album.objects.values_list("name", flat=True)) == ["Original"]

    @pytest.mark.parametrize("client", ["as_member", "as_editor", "as_admin"])
    def test_every_role_reads(self, request, client):
        assert request.getfixturevalue(client).get(URL).status_code == 200


class TestCreate:
    def test_admin_creates(self, as_admin):
        response = as_admin.post(URL, VALID, format="json")
        assert response.status_code == 201
        album = Album.objects.get()
        assert response.json()["id"] == album.pk
        assert (album.name, album.event, album.author) == ("Summer", "wedding", "Ann")

    def test_invalid_is_400(self, as_admin):
        response = as_admin.post(URL, {}, format="json")
        assert response.status_code == 400
        assert set(response.json()) == {"name", "event", "author"}
        assert not Album.objects.exists()

    def test_duplicate_is_400(self, as_admin, make_album):
        make_album(name="Summer")
        assert as_admin.post(URL, VALID, format="json").status_code == 400


class TestUpdate:
    def test_put_replaces(self, as_admin, make_album):
        album = make_album()
        assert as_admin.put(detail(album), VALID, format="json").status_code == 200
        album.refresh_from_db()
        assert (album.name, album.event, album.author) == ("Summer", "wedding", "Ann")

    def test_put_needs_every_field(self, as_admin, make_album):
        assert as_admin.put(detail(make_album()), {"author": "Bea"}, format="json").status_code == 400

    def test_patch_changes_only_what_is_sent(self, as_admin, make_album):
        album = make_album(name="Keep")
        assert as_admin.patch(detail(album), {"author": "Bea"}, format="json").status_code == 200
        album.refresh_from_db()
        assert (album.name, album.author) == ("Keep", "Bea")

    @pytest.mark.parametrize("method", ["put", "patch"])
    def test_unknown_is_404(self, as_admin, method):
        assert getattr(as_admin, method)(f"{URL}999999/", VALID, format="json").status_code == 404


class TestDelete:
    def test_deletes_the_album_and_only_its_photos(self, as_admin, make_album, make_photo):
        album, other = make_album(), make_album()
        make_photo(album=album)
        kept = make_photo(album=other)
        assert as_admin.delete(detail(album)).status_code == 204
        assert list(Album.objects.all()) == [other]
        assert list(Photo.objects.all()) == [kept]

    def test_unknown_is_404(self, as_admin):
        assert as_admin.delete(f"{URL}999999/").status_code == 404
