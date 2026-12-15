from types import SimpleNamespace

import pytest
from django.contrib.auth.models import AnonymousUser

from apps.users.models import User
from apps.users.permissions import IsAdminRole, IsAdminRoleOrReadOnly

READS = ["GET", "HEAD", "OPTIONS"]
WRITES = ["POST", "PUT", "PATCH", "DELETE"]
NOT_ADMINS = [None, "user", "editor"]


def allowed(permission, method, role):
    user = User(role=role) if role else AnonymousUser()
    return permission().has_permission(SimpleNamespace(method=method, user=user), view=None)


@pytest.mark.parametrize("method", READS + WRITES)
def test_admin_role_allows_admins(method):
    assert allowed(IsAdminRole, method, "admin")


@pytest.mark.parametrize("role", NOT_ADMINS)
@pytest.mark.parametrize("method", READS + WRITES)
def test_admin_role_denies_everyone_else(method, role):
    assert not allowed(IsAdminRole, method, role)


@pytest.mark.parametrize("role", NOT_ADMINS + ["admin"])
@pytest.mark.parametrize("method", READS)
def test_read_only_allows_everyone_to_read(method, role):
    assert allowed(IsAdminRoleOrReadOnly, method, role)


@pytest.mark.parametrize("method", WRITES)
def test_read_only_allows_admins_to_write(method):
    assert allowed(IsAdminRoleOrReadOnly, method, "admin")


@pytest.mark.parametrize("role", NOT_ADMINS)
@pytest.mark.parametrize("method", WRITES)
def test_read_only_denies_writes_to_everyone_else(method, role):
    assert not allowed(IsAdminRoleOrReadOnly, method, role)
