from django.db.models import Count
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.permissions import SAFE_METHODS, AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from ..albums.models import Album
from ..schema import ADMIN_ERRORS, OPTIONAL_TOKEN, invalid
from ..users.models import User
from ..users.permissions import IsAdminRole
from .models import AppSettings
from .serializers import AppSettingsSerializer


class AppSettingsView(APIView):
    """Anyone reads the settings, as the website needs them; only admins change them."""

    def get_permissions(self):
        return [AllowAny()] if self.request.method in SAFE_METHODS else [IsAdminRole()]

    @extend_schema(
        summary="Get the website settings",
        description="Returns the values that admins can change: order limits, currency, album types, roles and public contact details. No account is needed.",
        auth=OPTIONAL_TOKEN,
        responses=AppSettingsSerializer,
    )
    def get(self, request):
        return Response(AppSettingsSerializer(AppSettings.load()).data)

    @extend_schema(
        summary="Change the website settings (admin)",
        description="Changes only the settings that are sent; a list is replaced as a whole. An album type or role in use cannot be removed.",
        request=AppSettingsSerializer,
        responses={200: AppSettingsSerializer, 400: invalid(), **ADMIN_ERRORS},
    )
    def patch(self, request):
        instance = AppSettings.load()
        # Validated whole: a partial serializer would also accept incomplete items in the lists.
        data = {**AppSettingsSerializer(instance).data, **request.data}
        serializer = AppSettingsSerializer(instance, data=data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


def _counts(model, column):
    rows = model.objects.values(column).annotate(count=Count("id")).order_by()
    return {row[column]: row["count"] for row in rows}


class SettingsUsageView(APIView):
    """What uses each album type and role. Apart from the settings, which are public."""

    permission_classes = [IsAdminRole]

    @extend_schema(
        summary="Count who uses each album type and role (admin)",
        description="Returns the number of albums of each type and of users with each role. Those listed here cannot be removed from the settings.",
        responses={
            200: inline_serializer(
                "SettingsUsage",
                {
                    "album_types": serializers.DictField(child=serializers.IntegerField()),
                    "roles": serializers.DictField(child=serializers.IntegerField()),
                },
            ),
            **ADMIN_ERRORS,
        },
    )
    def get(self, request):
        return Response({"album_types": _counts(Album, "event"), "roles": _counts(User, "role")})
