from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from .models import User

PASSWORD = "c0rrect-horse-battery"


class AuthTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user("boss", "boss@example.com", PASSWORD, role="admin")
        self.member = User.objects.create_user("member", "member@example.com", PASSWORD)

    def login_as(self, user):
        token = Token.objects.create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        return token


class RegisterTests(AuthTestCase):
    def register(self, **overrides):
        data = {"username": "newbie", "email": "newbie@example.com", "password": PASSWORD, **overrides}
        return self.client.post("/api/auth/register/", data, format="json")

    def test_creates_regular_user_with_hashed_password(self):
        response = self.register()
        self.assertEqual(response.status_code, 201)
        self.assertNotIn("password", response.data)
        user = User.objects.get(username="newbie")
        self.assertEqual(user.role, "user")
        self.assertTrue(user.check_password(PASSWORD))

    def test_cannot_self_assign_admin(self):
        self.register(role="admin", is_staff=True, is_superuser=True)
        user = User.objects.get(username="newbie")
        self.assertEqual(user.role, "user")
        self.assertFalse(user.is_staff or user.is_superuser)

    def test_does_not_issue_a_token(self):
        self.assertNotIn("token", self.register().data)
        self.assertFalse(Token.objects.exists())

    def test_rejects_duplicate_email_in_any_case(self):
        self.assertEqual(self.register(email="MEMBER@example.com").status_code, 400)

    def test_rejects_weak_password(self):
        self.assertEqual(self.register(password="12345").status_code, 400)


class LoginTests(AuthTestCase):
    def login(self, identifier, password=PASSWORD):
        return self.client.post(
            "/api/auth/login/", {"identifier": identifier, "password": password}, format="json"
        )

    def test_with_username_or_email(self):
        for identifier in ("member", "member@example.com", "MEMBER@example.com"):
            response = self.login(identifier)
            self.assertEqual(response.status_code, 200, identifier)
            self.assertEqual(response.data["token"], Token.objects.get(user=self.member).key)
            self.assertNotIn("password", response.data["user"])

    def test_rejects_bad_credentials_without_saying_which(self):
        wrong_password = self.login("member", "nope")
        unknown_user = self.login("ghost")
        self.assertEqual(wrong_password.status_code, 400)
        self.assertEqual(wrong_password.data, unknown_user.data)

    def test_rejects_inactive_user(self):
        self.member.is_active = False
        self.member.save()
        self.assertEqual(self.login("member").status_code, 400)

    def test_token_opens_a_session_and_logout_ends_it(self):
        token = self.login("member").data["token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token}")
        me = self.client.get("/api/users/me/")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.data["username"], "member")

        self.assertEqual(self.client.post("/api/auth/logout/").status_code, 204)
        self.assertEqual(self.client.get("/api/users/me/").status_code, 401)

    def test_expired_token_is_rejected(self):
        token = self.login_as(self.member)
        Token.objects.filter(pk=token.pk).update(created=timezone.now() - timedelta(days=8))
        self.assertEqual(self.client.get("/api/users/me/").status_code, 401)


class AdminAccessTests(AuthTestCase):
    def test_user_endpoints_are_admin_only(self):
        url = f"/api/users/{self.member.pk}/"
        self.assertEqual(self.client.get("/api/users/").status_code, 401)
        self.login_as(self.member)
        self.assertEqual(self.client.get("/api/users/").status_code, 403)
        self.assertEqual(self.client.get(url).status_code, 403)
        self.assertEqual(self.client.delete(url).status_code, 403)
        self.assertEqual(self.client.patch(url, {"role": "admin"}, format="json").status_code, 403)
        self.member.refresh_from_db()
        self.assertEqual(self.member.role, "user")

    def test_editor_is_not_an_admin(self):
        self.login_as(User.objects.create_user("ed", "ed@example.com", PASSWORD, role="editor"))
        self.assertEqual(self.client.get("/api/users/").status_code, 403)

    def test_admin_can_manage_users_without_seeing_passwords(self):
        self.login_as(self.admin)
        response = self.client.get("/api/users/")
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("password", response.data[0])

        created = self.client.post(
            "/api/users/",
            {"username": "x", "email": "x@example.com", "role": "editor", "password": PASSWORD},
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        self.assertTrue(User.objects.get(username="x").check_password(PASSWORD))

    def test_admin_create_requires_password(self):
        self.login_as(self.admin)
        response = self.client.post(
            "/api/users/", {"username": "x", "email": "x@example.com", "role": "user"}, format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_edit_without_password_keeps_it_and_session(self):
        token = self.login_as(self.admin)
        member_token = Token.objects.create(user=self.member)
        response = self.client.put(
            f"/api/users/{self.member.pk}/",
            {"username": "member", "email": "member@example.com", "role": "editor"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.member.refresh_from_db()
        self.assertTrue(self.member.check_password(PASSWORD))
        self.assertTrue(Token.objects.filter(pk=member_token.pk).exists())
        self.assertTrue(Token.objects.filter(pk=token.pk).exists())

    def test_password_change_hashes_and_ends_session(self):
        self.login_as(self.admin)
        member_token = Token.objects.create(user=self.member)
        self.client.patch(
            f"/api/users/{self.member.pk}/", {"password": "an0ther-long-secret"}, format="json"
        )
        self.member.refresh_from_db()
        self.assertTrue(self.member.check_password("an0ther-long-secret"))
        self.assertFalse(Token.objects.filter(pk=member_token.pk).exists())

    def test_albums_and_photos_public_read_admin_write(self):
        for path in ("/api/albums/", "/api/photos/"):
            self.client.credentials()
            self.assertEqual(self.client.get(path).status_code, 200, path)
            self.assertEqual(self.client.post(path, {}, format="json").status_code, 401, path)
            self.login_as(self.member)
            self.assertEqual(self.client.post(path, {}, format="json").status_code, 403, path)
            Token.objects.all().delete()
            self.login_as(self.admin)
            # 400: past the permission check, rejected only for the empty body.
            self.assertEqual(self.client.post(path, {}, format="json").status_code, 400, path)
            Token.objects.all().delete()


class DjangoAdminAccessTests(TestCase):
    def test_is_staff_follows_role(self):
        user = User.objects.create_user("u", "u@example.com", PASSWORD, is_staff=True)
        self.assertFalse(user.is_staff)
        user.role = "admin"
        user.save()
        self.assertTrue(user.is_staff)
        user.role = "user"
        user.save()
        self.assertFalse(user.is_staff)

    def test_createsuperuser_gets_admin_role(self):
        user = User.objects.create_superuser("root", "root@example.com", PASSWORD)
        self.assertEqual(user.role, "admin")
        self.assertTrue(user.is_staff and user.is_superuser)
