"""Pieces of the API documentation that several apps use. Nothing here runs in a request."""

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiResponse, inline_serializer
from rest_framework import serializers

DetailSerializer = inline_serializer("Detail", {"detail": serializers.CharField()})


def detail(description):
    """A response with a `detail` message."""
    return OpenApiResponse(DetailSerializer, description=description)


def invalid(description="Invalid data: the messages of each field."):
    return OpenApiResponse(OpenApiTypes.OBJECT, description=description)


NO_CONTENT = OpenApiResponse(description="Done. No content.")
NOT_LOGGED_IN = detail("Missing, invalid or expired token.")
NOT_ADMIN = detail("Only admins can do this.")
NOT_FOUND = detail("Not found.")
TOO_MANY = detail("Too many requests. See the `Retry-After` header.")

# For public reads of views whose permissions drf-spectacular cannot tell are public.
OPTIONAL_TOKEN = [{"tokenAuth": []}, {}]

# For endpoints that only admins can use.
ADMIN_ERRORS = {401: NOT_LOGGED_IN, 403: NOT_ADMIN}
