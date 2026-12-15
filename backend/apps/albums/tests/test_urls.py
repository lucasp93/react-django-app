import pytest
from django.urls import resolve, reverse

from apps.albums.views import AlbumViewSet


@pytest.mark.parametrize(
    "name, kwargs, path, actions",
    [
        ("album-list", {}, "/api/albums/", {"get": "list", "post": "create"}),
        (
            "album-detail",
            {"pk": 7},
            "/api/albums/7/",
            {"get": "retrieve", "put": "update", "patch": "partial_update", "delete": "destroy"},
        ),
    ],
)
def test_route(name, kwargs, path, actions):
    assert reverse(name, kwargs=kwargs) == path
    match = resolve(path)
    assert match.url_name == name
    assert match.func.cls is AlbumViewSet
    assert {method: action for method, action in match.func.actions.items() if method != "head"} == actions
