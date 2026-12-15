import pytest
from django.urls import resolve, reverse

from apps.users.views import (
    LoginView,
    LogoutView,
    PasswordResetConfirmView,
    PasswordResetView,
    RegisterView,
    UserViewSet,
)


@pytest.mark.parametrize(
    "name, path, view",
    [
        ("auth-register", "/api/auth/register/", RegisterView),
        ("auth-login", "/api/auth/login/", LoginView),
        ("auth-logout", "/api/auth/logout/", LogoutView),
        ("auth-password-reset", "/api/auth/password-reset/", PasswordResetView),
        ("auth-password-reset-confirm", "/api/auth/password-reset/confirm/", PasswordResetConfirmView),
    ],
)
def test_auth_route(name, path, view):
    assert reverse(name) == path
    assert resolve(path).func.view_class is view


@pytest.mark.parametrize(
    "name, kwargs, path, actions",
    [
        ("user-list", {}, "/api/users/", {"get": "list", "post": "create"}),
        (
            "user-detail",
            {"pk": 7},
            "/api/users/7/",
            {"get": "retrieve", "put": "update", "patch": "partial_update", "delete": "destroy"},
        ),
        # Must not be taken for the detail of a user with the id "me".
        ("user-me", {}, "/api/users/me/", {"get": "me"}),
    ],
)
def test_user_route(name, kwargs, path, actions):
    assert reverse(name, kwargs=kwargs) == path
    match = resolve(path)
    assert match.url_name == name
    assert match.func.cls is UserViewSet
    assert {method: action for method, action in match.func.actions.items() if method != "head"} == actions
