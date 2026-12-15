from unittest.mock import Mock

import pytest
from rest_framework.authtoken.models import Token

from apps.users.models import User
from apps.users.serializers import LoginSerializer, RegisterSerializer, UserSerializer

pytestmark = pytest.mark.django_db

NEW_PASSWORD = "an0ther-long-secret"


class TestUserSerializer:
    @pytest.fixture
    def valid(self, password):
        return {"username": "newbie", "email": "newbie@example.com", "role": "editor", "password": password}

    def test_never_exposes_the_password(self, member):
        assert set(UserSerializer(member).data) == {
            "id", "username", "role", "email", "first_name", "last_name", "phone",
            "date_joined", "updated_at", "last_login",
        }

    def test_creates_a_user_with_a_hashed_password(self, valid, password):
        serializer = UserSerializer(data=valid)
        assert serializer.is_valid(), serializer.errors
        user = serializer.save()
        user.refresh_from_db()
        assert user.role == "editor"
        assert user.password != password
        assert user.check_password(password)

    def test_profile_fields(self, valid):
        serializer = UserSerializer(data={**valid, "first_name": "Ann", "last_name": "Lee", "phone": "555"})
        assert serializer.is_valid(), serializer.errors
        user = serializer.save()
        assert (user.first_name, user.last_name, user.phone) == ("Ann", "Lee", "555")

    @pytest.mark.parametrize("field", ["username", "email", "role", "password"])
    def test_required_to_create(self, valid, field):
        del valid[field]
        serializer = UserSerializer(data=valid)
        assert not serializer.is_valid()
        assert list(serializer.errors) == [field]

    @pytest.mark.parametrize(
        "field, value",
        [
            ("username", ""),
            ("username", "has spaces"),
            ("email", "not an email"),
            ("phone", "1" * 31),
            ("password", ""),
            ("password", "Xq7#"),
            ("password", "password123"),
            ("password", "73915028461"),
        ],
    )
    def test_rejects_invalid_values(self, valid, field, value):
        serializer = UserSerializer(data={**valid, field: value})
        assert not serializer.is_valid()
        assert list(serializer.errors) == [field]

    def test_explains_an_invalid_role(self, valid):
        serializer = UserSerializer(data={**valid, "role": "owner"})
        assert not serializer.is_valid()
        assert serializer.errors["role"] == ["Invalid role. Must be one of: admin, editor, user"]

    @pytest.mark.parametrize("email", ["taken@example.com", "TAKEN@Example.com"])
    def test_rejects_a_taken_email_in_any_case(self, valid, make_user, email):
        make_user(email="taken@example.com")
        serializer = UserSerializer(data={**valid, "email": email})
        assert not serializer.is_valid()
        assert serializer.errors["email"] == ["An account with this email already exists."]

    def test_rejects_a_taken_username(self, valid, make_user):
        make_user(username="newbie")
        serializer = UserSerializer(data=valid)
        assert not serializer.is_valid()
        assert serializer.errors["username"][0].code == "unique"

    def test_lowercases_the_email(self, valid):
        serializer = UserSerializer(data={**valid, "email": "NewBie@Example.COM"})
        assert serializer.is_valid(), serializer.errors
        assert serializer.save().email == "newbie@example.com"

    def test_keeps_spaces_in_the_password(self, valid):
        serializer = UserSerializer(data={**valid, "password": "  spaced out secret  "})
        assert serializer.is_valid(), serializer.errors
        assert serializer.save().check_password("  spaced out secret  ")

    def test_update_without_password_keeps_it_and_the_session(self, member, password):
        token = Token.objects.create(user=member)
        data = {"username": member.username, "email": member.email, "role": "editor"}
        serializer = UserSerializer(member, data=data)
        assert serializer.is_valid(), serializer.errors
        serializer.save()
        member.refresh_from_db()
        assert member.role == "editor"
        assert member.check_password(password)
        assert Token.objects.filter(pk=token.pk).exists()

    def test_changing_the_password_ends_only_that_session(self, member, editor):
        Token.objects.create(user=member)
        other = Token.objects.create(user=editor)
        serializer = UserSerializer(member, data={"password": NEW_PASSWORD}, partial=True)
        assert serializer.is_valid(), serializer.errors
        serializer.save()
        member.refresh_from_db()
        assert member.check_password(NEW_PASSWORD)
        assert list(Token.objects.all()) == [other]

    def test_changed_password_cannot_look_like_the_username(self, make_user):
        user = make_user(username="bartholomew.jones")
        serializer = UserSerializer(user, data={"password": "bartholomew.jones"}, partial=True)
        assert not serializer.is_valid()
        assert serializer.errors["password"][0].code == "password_too_similar"

    def test_new_password_cannot_look_like_the_username(self, valid):
        data = {**valid, "username": "bartholomew.jones", "password": "bartholomew.jones"}
        assert not UserSerializer(data=data).is_valid()

    def test_changed_password_cannot_look_like_the_new_username(self, member):
        data = {"username": "bartholomew.jones", "password": "bartholomew.jones"}
        serializer = UserSerializer(member, data=data, partial=True)
        assert not serializer.is_valid()
        assert serializer.errors["password"][0].code == "password_too_similar"
        assert member.username != "bartholomew.jones"

    def test_username_cannot_be_another_email(self, valid):
        serializer = UserSerializer(data={**valid, "username": "victim@example.com"})
        assert not serializer.is_valid()
        assert list(serializer.errors) == ["username"]

    def test_cannot_be_renamed_to_another_email(self, member):
        serializer = UserSerializer(member, data={"username": "victim@example.com"}, partial=True)
        assert not serializer.is_valid()
        assert list(serializer.errors) == ["username"]

    @pytest.mark.parametrize("with_email", [True, False])
    def test_can_be_renamed_to_the_own_email(self, member, with_email):
        email = "new@example.com" if with_email else member.email
        data = {"username": email, **({"email": email} if with_email else {})}
        serializer = UserSerializer(member, data=data, partial=True)
        assert serializer.is_valid(), serializer.errors

    def test_existing_username_with_an_at_can_still_be_edited(self, make_user):
        user = make_user(username="old@style")
        serializer = UserSerializer(user, data={"username": "old@style", "email": user.email, "role": "editor"})
        assert serializer.is_valid(), serializer.errors

    def test_an_edit_does_not_undo_a_password_reset_made_meanwhile(self, member):
        stale = User.objects.get(pk=member.pk)
        member.set_password(NEW_PASSWORD)
        member.save()
        serializer = UserSerializer(stale, data={"phone": "555"}, partial=True)
        assert serializer.is_valid(), serializer.errors
        serializer.save()
        member.refresh_from_db()
        assert member.check_password(NEW_PASSWORD)
        assert member.phone == "555"

    @pytest.mark.parametrize("role, is_staff", [("admin", True), ("editor", False)])
    def test_a_role_change_saves_the_access_flags(self, make_user, role, is_staff):
        user = User.objects.create_superuser("root", "root@example.com", "secret") if role == "editor" else make_user()
        serializer = UserSerializer(user, data={"role": role}, partial=True)
        assert serializer.is_valid(), serializer.errors
        serializer.save()
        user.refresh_from_db()
        assert user.is_staff is is_staff
        if role == "editor":
            assert not user.is_superuser

    def test_promoting_gives_staff_access(self, member):
        serializer = UserSerializer(member, data={"role": "admin"}, partial=True)
        assert serializer.is_valid(), serializer.errors
        assert serializer.save().is_staff

    def test_ignores_privilege_fields(self, valid):
        serializer = UserSerializer(data={**valid, "is_staff": True, "is_superuser": True})
        assert serializer.is_valid(), serializer.errors
        user = serializer.save()
        assert not user.is_staff
        assert not user.is_superuser


class TestRegisterSerializer:
    @pytest.fixture
    def valid(self, password):
        return {"username": "newbie", "email": "newbie@example.com", "password": password}

    def test_creates_a_regular_user(self, valid, password):
        serializer = RegisterSerializer(data=valid)
        assert serializer.is_valid(), serializer.errors
        user = serializer.save()
        assert user.role == "user"
        assert user.check_password(password)
        assert set(serializer.data) == {"id", "username", "email"}

    def test_cannot_choose_a_role(self, valid):
        serializer = RegisterSerializer(data={**valid, "role": "admin", "is_staff": True, "is_superuser": True})
        assert serializer.is_valid(), serializer.errors
        user = serializer.save()
        assert user.role == "user"
        assert not user.is_staff
        assert not user.is_superuser

    @pytest.mark.parametrize("field", ["username", "email", "password"])
    def test_required_fields(self, valid, field):
        del valid[field]
        serializer = RegisterSerializer(data=valid)
        assert not serializer.is_valid()
        assert list(serializer.errors) == [field]

    @pytest.mark.parametrize(
        "field, value",
        [
            ("username", "has spaces"),
            ("username", "x" * 151),
            ("email", "not an email"),
            ("password", "Xq7#"),
            ("password", "password123"),
            ("password", "73915028461"),
        ],
    )
    def test_rejects_invalid_values(self, valid, field, value):
        serializer = RegisterSerializer(data={**valid, field: value})
        assert not serializer.is_valid()
        assert list(serializer.errors) == [field]

    @pytest.mark.parametrize("email", ["taken@example.com", "TAKEN@example.com"])
    def test_rejects_a_taken_email_in_any_case(self, valid, make_user, email):
        make_user(email="taken@example.com")
        serializer = RegisterSerializer(data={**valid, "email": email})
        assert not serializer.is_valid()
        assert serializer.errors["email"] == ["An account with this email already exists."]

    def test_rejects_a_taken_username(self, valid, make_user):
        make_user(username="newbie")
        assert not RegisterSerializer(data=valid).is_valid()

    def test_lowercases_the_email(self, valid):
        serializer = RegisterSerializer(data={**valid, "email": "NewBie@Example.COM"})
        assert serializer.is_valid(), serializer.errors
        assert serializer.save().email == "newbie@example.com"

    def test_keeps_spaces_in_the_password(self, valid):
        serializer = RegisterSerializer(data={**valid, "password": "  spaced out secret  "})
        assert serializer.is_valid(), serializer.errors
        assert serializer.save().check_password("  spaced out secret  ")

    def test_password_cannot_look_like_the_username(self, valid):
        data = {**valid, "username": "bartholomew.jones", "password": "bartholomew.jones"}
        assert not RegisterSerializer(data=data).is_valid()

    @pytest.mark.parametrize(
        "field, value, password",
        [
            ("email", "montgomery.alexandra@example.com", "montgomery.alexandra"),
            ("username", "Bartholomew.Jones", "bartholomew.jones"),
        ],
    )
    def test_password_cannot_look_like_the_account(self, valid, field, value, password):
        serializer = RegisterSerializer(data={**valid, field: value, "password": password})
        assert not serializer.is_valid()
        assert serializer.errors["password"][0].code == "password_too_similar"

    def test_shows_the_password_error_along_with_the_others(self, valid):
        data = {**valid, "username": "bartholomew.jones", "email": "nope", "password": "bartholomew.jones"}
        serializer = RegisterSerializer(data=data)
        assert not serializer.is_valid()
        assert set(serializer.errors) == {"email", "password"}

    @pytest.mark.parametrize("value", [None, 12, ["a"], {"a": 1}, "x" * 100_000])
    def test_password_check_survives_any_username(self, valid, value):
        serializer = RegisterSerializer(data={**valid, "username": value})
        serializer.is_valid()  # Must not raise.
        assert "password" not in serializer.errors

    @pytest.mark.parametrize("username", ["victim@example.com", "someone@nowhere", "@newbie", "newbie@"])
    def test_username_cannot_be_another_email(self, valid, username):
        serializer = RegisterSerializer(data={**valid, "username": username})
        assert not serializer.is_valid()
        assert serializer.errors == {
            "username": ["A username can only contain @ if it is the same as your email."]
        }

    @pytest.mark.parametrize("username", ["newbie@example.com", "NewBie@Example.com"])
    def test_username_can_be_the_own_email(self, valid, username):
        serializer = RegisterSerializer(data={**valid, "username": username})
        assert serializer.is_valid(), serializer.errors


class TestLoginSerializer:
    @pytest.mark.parametrize("identifier", ["ann", "ann@example.com", "ANN@Example.com"])
    def test_accepts_username_or_email(self, make_user, password, identifier):
        user = make_user(username="ann", email="ann@example.com")
        serializer = LoginSerializer(data={"identifier": identifier, "password": password})
        assert serializer.is_valid(), serializer.errors
        assert serializer.validated_data["user"] == user

    @pytest.mark.parametrize("secret", ["wrong", " c0rrect-horse-battery "])
    def test_says_when_the_password_is_wrong(self, make_user, secret):
        make_user(username="ann")
        serializer = LoginSerializer(data={"identifier": "ann", "password": secret})
        assert not serializer.is_valid()
        assert serializer.errors == {"non_field_errors": ["Incorrect password."]}

    @pytest.mark.parametrize("identifier, kind", [("ghost", "username"), ("ghost@example.com", "email")])
    def test_says_when_the_account_does_not_exist(self, password, identifier, kind):
        serializer = LoginSerializer(data={"identifier": identifier, "password": password})
        assert not serializer.is_valid()
        assert serializer.errors == {"non_field_errors": [f"No account exists with this {kind}."]}

    def test_rejects_an_inactive_user(self, make_user, password):
        make_user(username="ann", is_active=False)
        assert not LoginSerializer(data={"identifier": "ann", "password": password}).is_valid()

    @pytest.mark.parametrize("field", ["identifier", "password"])
    def test_required_fields(self, field):
        data = {"identifier": "ann", "password": "secret"}
        del data[field]
        serializer = LoginSerializer(data=data)
        assert not serializer.is_valid()
        assert list(serializer.errors) == [field]

    def test_username_cannot_hijack_another_users_email(self, make_user, password):
        victim = make_user(email="victim@example.com")
        User.objects.create_user("victim@example.com", "attacker@example.com", "different-secret-123")
        serializer = LoginSerializer(data={"identifier": "victim@example.com", "password": password})
        assert serializer.is_valid()
        assert serializer.validated_data["user"] == victim

    def test_email_owner_cannot_lock_out_that_username(self, make_user, password):
        owner = make_user(username="name@example.com", email="owner@example.com")
        User.objects.create_user("other", "name@example.com", "different-secret-123")
        serializer = LoginSerializer(data={"identifier": "name@example.com", "password": password})
        assert serializer.is_valid()
        assert serializer.validated_data["user"] == owner

    def test_with_a_shared_password_the_email_wins(self, make_user, password):
        make_user(username="name@example.com", email="owner@example.com")
        by_email = make_user(email="name@example.com")
        serializer = LoginSerializer(data={"identifier": "name@example.com", "password": password})
        assert serializer.is_valid()
        assert serializer.validated_data["user"] == by_email

    def test_hashes_once_when_the_username_is_the_own_email(self, make_user, monkeypatch):
        make_user(username="ann@example.com", email="ann@example.com")
        authenticate = Mock(return_value=None)
        monkeypatch.setattr("apps.users.serializers.authenticate", authenticate)
        LoginSerializer(data={"identifier": "ann@example.com", "password": "wrong"}).is_valid()
        assert authenticate.call_count == 1
