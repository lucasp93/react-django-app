import pytest
from django.urls import resolve, reverse

from apps.photos.views import PhotoViewSet


@pytest.mark.parametrize(
    "name, kwargs, path, actions",
    [
        ("photo-list", {}, "/api/photos/", {"get": "list", "post": "create"}),
        (
            "photo-detail",
            {"pk": 7},
            "/api/photos/7/",
            {"get": "retrieve", "put": "update", "patch": "partial_update", "delete": "destroy"},
        ),
        # Must not be taken for the detail of a photo with the id "favorites".
        ("photo-favorites", {}, "/api/photos/favorites/", {"get": "favorites"}),
        ("photo-favorite", {"pk": 7}, "/api/photos/7/favorite/", {"put": "favorite", "delete": "favorite"}),
    ],
)
def test_route(name, kwargs, path, actions):
    assert reverse(name, kwargs=kwargs) == path
    match = resolve(path)
    assert match.url_name == name
    assert match.func.cls is PhotoViewSet
    assert {method: action for method, action in match.func.actions.items() if method != "head"} == actions
