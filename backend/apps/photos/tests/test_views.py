import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.photos.models import Photo

pytestmark = pytest.mark.django_db

URL = "/api/photos/"
FAVORITES_URL = f"{URL}favorites/"


def detail(photo):
    return f"{URL}{photo.pk}/"


def favorite(photo):
    return f"{URL}{photo.pk}/favorite/"


def ids(response):
    assert response.status_code == 200
    return [item["id"] for item in response.json()]


@pytest.fixture
def payload(make_album):
    return {
        "name": "Beach",
        "author": "Bea",
        "url": "https://example.com/beach.jpg",
        "album": make_album().pk,
        "featured": True,
    }


class TestList:
    def test_is_public(self, api, make_photo):
        photo = make_photo()
        assert ids(api.get(URL)) == [photo.pk]

    def test_empty(self, api):
        assert api.get(URL).json() == []

    def test_oldest_first(self, api, make_photo):
        photos = [make_photo() for _ in range(3)]
        photos[0].save()
        assert ids(api.get(URL)) == [photo.pk for photo in photos]

    def test_filters_by_album(self, api, make_album, make_photo):
        album = make_album()
        photo = make_photo(album=album)
        make_photo()
        assert ids(api.get(URL, {"album_id": album.pk})) == [photo.pk]
        assert ids(api.get(URL, {"album_id": 999999})) == []

    @pytest.mark.parametrize(
        "value, featured",
        [("True", True), ("true", True), ("1", True), ("t", True)]
        + [("False", False), ("false", False), ("0", False), ("f", False)],
    )
    def test_filters_by_featured(self, api, make_photo, value, featured):
        photos = {state: make_photo(featured=state) for state in (True, False)}
        assert ids(api.get(URL, {"featured": value})) == [photos[featured].pk]

    def test_combines_filters(self, api, make_album, make_photo):
        album = make_album()
        wanted = make_photo(album=album, featured=True)
        make_photo(album=album)
        make_photo(featured=True)
        assert ids(api.get(URL, {"album_id": album.pk, "featured": "True"})) == [wanted.pk]

    def test_query_count_does_not_grow(self, as_member, make_photo):
        def queries():
            with CaptureQueriesContext(connection) as context:
                assert as_member.get(URL).status_code == 200
            return len(context)

        make_photo()
        before = queries()
        for _ in range(4):
            make_photo()
        assert queries() == before

    @pytest.mark.parametrize(
        "param, value", [("album_id", "abc"), ("album_id", "1.5"), ("featured", "maybe"), ("featured", "2")]
    )
    def test_invalid_filter_is_400(self, api, make_photo, param, value):
        make_photo()
        response = api.get(URL, {param: value})
        assert response.status_code == 400
        assert param in response.json()

    def test_a_nul_character_in_a_filter_is_400(self, api):
        assert api.get(f"{URL}?album_id=%00").status_code == 400

    @pytest.mark.parametrize("query", [{}, {"featured": ""}, {"album_id": ""}, {"unknown": "x"}])
    def test_no_filter_returns_featured_and_not_featured(self, api, make_photo, query):
        make_photo(featured=True)
        make_photo(featured=False)
        assert len(ids(api.get(URL, query))) == 2

    @pytest.mark.parametrize("album_id", [0, -1, 10**25])
    def test_impossible_album_is_empty(self, api, make_photo, album_id):
        make_photo()
        assert ids(api.get(URL, {"album_id": album_id})) == []


class TestRetrieve:
    def test_is_public(self, api, make_photo):
        photo = make_photo(name="Beach")
        response = api.get(detail(photo))
        assert response.status_code == 200
        assert response.json()["name"] == "Beach"

    def test_tells_whether_it_is_a_favorite(self, api, as_member, member, make_photo):
        photo = make_photo()
        photo.favorited_by.add(member)
        assert as_member.get(detail(photo)).json()["is_favorite"] is True
        assert api.get(detail(photo)).json()["is_favorite"] is False

    def test_unknown_is_404(self, api):
        assert api.get(f"{URL}999999/").status_code == 404


class TestPermissions:
    @pytest.mark.parametrize("client, status", [("api", 401), ("as_member", 403), ("as_editor", 403)])
    @pytest.mark.parametrize("method", ["post", "put", "patch", "delete"])
    def test_only_admins_write(self, request, make_photo, payload, client, status, method):
        photo = make_photo(name="Original")
        url = URL if method == "post" else detail(photo)
        response = getattr(request.getfixturevalue(client), method)(url, payload, format="json")
        assert response.status_code == status
        assert list(Photo.objects.values_list("name", flat=True)) == ["Original"]

    @pytest.mark.parametrize("client", ["as_member", "as_editor", "as_admin"])
    def test_every_role_reads(self, request, client):
        assert request.getfixturevalue(client).get(URL).status_code == 200


class TestCreate:
    def test_admin_creates(self, as_admin, payload):
        response = as_admin.post(URL, payload, format="json")
        assert response.status_code == 201
        photo = Photo.objects.get()
        assert response.json()["id"] == photo.pk
        assert response.json()["is_favorite"] is False
        assert (photo.name, photo.featured, photo.album.pk) == ("Beach", True, payload["album"])

    def test_invalid_is_400(self, as_admin):
        assert as_admin.post(URL, {}, format="json").status_code == 400
        assert not Photo.objects.exists()


class TestUpdate:
    def test_put_replaces(self, as_admin, make_photo, payload):
        photo = make_photo()
        assert as_admin.put(detail(photo), payload, format="json").status_code == 200
        photo.refresh_from_db()
        assert (photo.name, photo.author, photo.featured, photo.album.pk) == ("Beach", "Bea", True, payload["album"])

    def test_put_keeps_favorites(self, as_admin, member, make_photo, payload):
        photo = make_photo()
        photo.favorited_by.add(member)
        as_admin.put(detail(photo), payload, format="json")
        assert list(photo.favorited_by.all()) == [member]

    def test_put_needs_every_field(self, as_admin, make_photo):
        assert as_admin.put(detail(make_photo()), {"name": "New"}, format="json").status_code == 400

    def test_patch_with_the_album(self, as_admin, make_photo):
        photo = make_photo(name="Keep")
        data = {"album": photo.album.pk, "featured": True}
        assert as_admin.patch(detail(photo), data, format="json").status_code == 200
        photo.refresh_from_db()
        assert (photo.name, photo.featured) == ("Keep", True)

    def test_patch_without_the_album(self, as_admin, make_photo):
        photo = make_photo()
        album = photo.album
        assert as_admin.patch(detail(photo), {"featured": True}, format="json").status_code == 200
        photo.refresh_from_db()
        assert (photo.featured, photo.album) == (True, album)

    @pytest.mark.parametrize("album", [None, "", 999999])
    def test_patch_cannot_remove_the_album(self, as_admin, make_photo, album):
        response = as_admin.patch(detail(make_photo()), {"album": album}, format="json")
        assert response.status_code == 400
        assert "album" in response.json()

    @pytest.mark.parametrize("method", ["put", "patch"])
    def test_unknown_is_404(self, as_admin, payload, method):
        assert getattr(as_admin, method)(f"{URL}999999/", payload, format="json").status_code == 404


class TestDelete:
    def test_admin_deletes(self, as_admin, make_photo):
        photo, kept = make_photo(), make_photo()
        assert as_admin.delete(detail(photo)).status_code == 204
        assert list(Photo.objects.all()) == [kept]

    def test_unknown_is_404(self, as_admin):
        assert as_admin.delete(f"{URL}999999/").status_code == 404


class TestFavorites:
    @pytest.mark.parametrize("client", ["as_member", "as_editor", "as_admin"])
    def test_mark_and_unmark(self, request, make_photo, client):
        user_client = request.getfixturevalue(client)
        photo, _ = make_photo(), make_photo()

        assert user_client.put(favorite(photo)).status_code == 204
        assert [item["is_favorite"] for item in user_client.get(URL).json()] == [True, False]
        assert ids(user_client.get(FAVORITES_URL)) == [photo.pk]

        assert user_client.delete(favorite(photo)).status_code == 204
        assert [item["is_favorite"] for item in user_client.get(URL).json()] == [False, False]
        assert ids(user_client.get(FAVORITES_URL)) == []

    def test_repeating_a_request_is_harmless(self, as_member, make_photo):
        photo = make_photo()
        for method, expected in (("put", 1), ("put", 1), ("delete", 0), ("delete", 0)):
            assert getattr(as_member, method)(favorite(photo)).status_code == 204
            assert photo.favorited_by.count() == expected

    def test_are_private_to_each_user(self, as_member, as_editor, api, make_photo):
        photo = make_photo()
        as_member.put(favorite(photo))
        for other in (as_editor, api):
            assert other.get(URL).json()[0]["is_favorite"] is False
        assert ids(as_editor.get(FAVORITES_URL)) == []

        as_editor.put(favorite(photo))
        as_editor.delete(favorite(photo))
        assert as_member.get(URL).json()[0]["is_favorite"] is True

    @pytest.mark.parametrize("method", ["put", "delete"])
    def test_login_is_required_to_change(self, api, make_photo, method):
        assert getattr(api, method)(favorite(make_photo())).status_code == 401

    def test_login_is_required_to_list(self, api):
        assert api.get(FAVORITES_URL).status_code == 401

    @pytest.mark.parametrize("method", ["put", "delete"])
    def test_unknown_photo_is_404(self, as_member, method):
        assert getattr(as_member, method)(f"{URL}999999/favorite/").status_code == 404

    @pytest.mark.parametrize("method", ["get", "post", "patch"])
    def test_other_methods_are_not_allowed(self, as_admin, make_photo, method):
        assert getattr(as_admin, method)(favorite(make_photo())).status_code == 405
