from drf_spectacular.extensions import OpenApiAuthenticationExtension
from drf_spectacular.utils import inline_serializer
from rest_framework import serializers

from .serializers import UserSerializer


class ExpiringTokenScheme(OpenApiAuthenticationExtension):
    """Describes ExpiringTokenAuthentication, which drf-spectacular does not recognize by itself."""

    target_class = "apps.users.authentication.ExpiringTokenAuthentication"
    name = "tokenAuth"

    def get_security_definition(self, auto_schema):
        return {
            "type": "apiKey",
            "in": "header",
            "name": "Authorization",
            "description": "`Token <token>`, with the token returned by the login.",
        }


LoginResponseSerializer = inline_serializer(
    "LoginResponse", {"token": serializers.CharField(), "user": UserSerializer()}
)
