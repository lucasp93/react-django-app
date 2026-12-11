from django.test import TestCase
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from apps.albums.models import Album
from apps.users.models import User

from .models import Photo


class FavoriteTests(TestCase):
    def setUp(self):
        album = Album.objects.create(name="Album", event="family", author="Ann")
        self.photo, self.other_photo = (
            Photo.objects.create(name=name, author="Ann", url="https://example.com/a.jpg", album=album)
            for name in ("one", "two")
        )
        self.url = f"/api/photos/{self.photo.pk}/favorite/"
        self.list_url = f"/api/photos/?album_id={album.pk}"
        self.member = self.client_for("member")

    def client_for(self, username):
        user = User.objects.create_user(username, f"{username}@example.com", "pw")
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Token {Token.objects.create(user=user).key}")
        return client

    def flags(self, client):
        return [photo["is_favorite"] for photo in client.get(self.list_url).data]

    def test_regular_user_can_mark_and_unmark(self):
        self.assertEqual(self.member.put(self.url).status_code, 204)
        self.assertEqual(self.flags(self.member), [True, False])
        self.assertEqual([p["name"] for p in self.member.get("/api/photos/favorites/").data], ["one"])

        self.assertEqual(self.member.delete(self.url).status_code, 204)
        self.assertEqual(self.flags(self.member), [False, False])
        self.assertEqual(self.member.get("/api/photos/favorites/").data, [])

    def test_repeating_a_request_is_harmless(self):
        for method in (self.member.put, self.member.put, self.member.delete, self.member.delete):
            self.assertEqual(method(self.url).status_code, 204)

    def test_favorites_are_private_to_each_user(self):
        other = self.client_for("other")
        self.member.put(self.url)
        self.assertEqual(self.flags(other), [False, False])
        self.assertEqual(other.get("/api/photos/favorites/").data, [])
        other.put(self.url)
        other.delete(self.url)
        self.assertEqual(self.flags(self.member), [True, False])

    def test_anonymous_can_view_but_not_favorite(self):
        self.member.put(self.url)
        anonymous = APIClient()
        self.assertEqual(self.flags(anonymous), [False, False])
        self.assertEqual(anonymous.put(self.url).status_code, 401)
        self.assertEqual(anonymous.delete(self.url).status_code, 401)
        self.assertEqual(anonymous.get("/api/photos/favorites/").status_code, 401)

    def test_unknown_photo_is_404(self):
        self.assertEqual(self.member.put("/api/photos/999999/favorite/").status_code, 404)

    def test_regular_user_still_cannot_edit_photos(self):
        detail = f"/api/photos/{self.photo.pk}/"
        self.assertEqual(self.member.delete(detail).status_code, 403)
        self.assertEqual(self.member.put(detail, {}, format="json").status_code, 403)
