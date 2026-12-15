from datetime import timedelta

import pytest
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.db import IntegrityError
from django.utils import timezone

from apps.users.models import User

pytestmark = pytest.mark.django_db


def test_migrations_are_up_to_date():
    call_command("makemigrations", "users", check=True, dry_run=True, verbosity=0)


def test_table_name():
    assert User._meta.db_table == "users"


def test_defaults():
    user = User.objects.create_user("ann", "ann@example.com", "secret")
    assert user.role == "user"
    assert user.phone == ""
    assert user.is_active
    assert not user.is_staff
    assert not user.is_superuser


def test_password_is_hashed(make_user, password):
    user = make_user()
    assert user.password != password
    assert user.check_password(password)


@pytest.mark.parametrize("role, expected", [("admin", True), ("editor", False), ("user", False)])
def test_admin_access_follows_the_role(make_user, role, expected):
    user = make_user(role)
    assert user.is_admin is expected
    assert user.is_staff is expected


def test_is_staff_cannot_be_set_by_hand(make_user):
    assert not make_user(is_staff=True).is_staff


def test_is_superuser_cannot_be_set_by_hand(make_user):
    assert not make_user(is_superuser=True).is_superuser


def test_changing_the_role_updates_is_staff(member):
    member.role = "admin"
    member.save()
    member.refresh_from_db()
    assert member.is_staff
    member.role = "user"
    member.save()
    member.refresh_from_db()
    assert not member.is_staff


def test_demoting_a_superuser_removes_every_privilege():
    user = User.objects.create_superuser("root", "root@example.com", "secret")
    user.role = "editor"
    user.save()
    user.refresh_from_db()
    assert not user.is_staff
    assert not user.is_superuser


@pytest.mark.parametrize("extra", [{}, {"role": "user"}])
def test_createsuperuser_gets_the_admin_role(extra):
    user = User.objects.create_superuser("root", "root@example.com", "secret", **extra)
    user.refresh_from_db()
    assert user.role == "admin"
    assert user.is_staff
    assert user.is_superuser


@pytest.mark.parametrize("role, status", [("admin", 200), ("editor", 302), ("user", 302)])
def test_django_admin_site_follows_the_role(client, make_user, role, status):
    client.force_login(make_user(role))
    assert client.get("/admin/").status_code == status


@pytest.mark.parametrize("field", ["username", "email"])
def test_unique_fields(make_user, field):
    existing = make_user()
    with pytest.raises(IntegrityError):
        make_user(**{field: getattr(existing, field)})


@pytest.mark.parametrize(
    "field, value",
    [
        ("username", ""),
        ("username", "has spaces"),
        ("email", ""),
        ("email", "not an email"),
        ("role", "owner"),
        ("phone", "1" * 31),
    ],
)
def test_rejects_invalid_fields(make_user, field, value):
    user = make_user()
    setattr(user, field, value)
    with pytest.raises(ValidationError) as error:
        user.full_clean()
    assert list(error.value.message_dict) == [field]


def test_str(make_user):
    assert str(make_user("editor", username="eddie")) == "eddie (editor)"


def test_newest_first(make_user):
    older, newer = make_user(), make_user()
    User.objects.filter(pk=older.pk).update(date_joined=timezone.now() - timedelta(days=1))
    assert list(User.objects.all()) == [newer, older]


def test_updated_at_changes_on_save(member):
    past = timezone.now() - timedelta(days=1)
    User.objects.filter(pk=member.pk).update(updated_at=past)
    member.save()
    member.refresh_from_db()
    assert member.updated_at > past


@pytest.mark.parametrize("logged_in", [True, False])
def test_to_dict(make_user, logged_in):
    moment = timezone.now() if logged_in else None
    user = make_user(first_name="Ann", last_name="Lee", phone="555", last_login=moment)
    assert user.to_dict() == {
        "id": user.pk,
        "username": user.username,
        "role": "user",
        "email": user.email,
        "first_name": "Ann",
        "last_name": "Lee",
        "phone": "555",
        "last_login": moment.isoformat() if moment else None,
        "date_joined": user.date_joined.isoformat(),
        "updated_at": user.updated_at.isoformat(),
    }
