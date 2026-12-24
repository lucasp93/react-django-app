from rest_framework import serializers

from ..albums.models import Album
from ..users.models import User
from .models import AppSettings, default_order_statuses

# Roles that the permissions and the sign-up depend on.
REQUIRED_ROLES = ["admin", "user"]


class LabelsSerializer(serializers.Serializer):
    en = serializers.CharField(max_length=30)
    es = serializers.CharField(max_length=30)


class OptionSerializer(serializers.Serializer):
    # Saved in albums and users, and part of the address of the portfolio pages.
    value = serializers.RegexField(
        r"^[a-z0-9_-]+\Z",
        max_length=20,
        error_messages={"invalid": "Use only lowercase letters, numbers, - and _."},
    )
    labels = LabelsSerializer()


class StatusColorSerializer(serializers.Serializer):
    value = serializers.CharField()
    color = serializers.RegexField(r"^#[0-9a-fA-F]{6}\Z", error_messages={"invalid": "Use a color such as #00b894."})


class AppSettingsSerializer(serializers.ModelSerializer):
    order_statuses = StatusColorSerializer(many=True)
    album_types = OptionSerializer(many=True, allow_empty=False)
    roles = OptionSerializer(many=True, allow_empty=False)

    class Meta:
        model = AppSettings
        exclude = ["id"]

    def validate_order_statuses(self, statuses):
        # Sales and statistics depend on these: only their colors and order change.
        expected = sorted(item["value"] for item in default_order_statuses())
        if sorted(item["value"] for item in statuses) != expected:
            raise serializers.ValidationError(f"Must have each of these once: {', '.join(expected)}.")
        return statuses

    def validate_album_types(self, types):
        values = self._unique(types)
        if "other" in values:
            raise serializers.ValidationError('"other" is already an option of the contact form.')
        self._keep_used(values, "album_types", Album, "event", "albums")
        return types

    def validate_roles(self, roles):
        values = self._unique(roles)
        missing = [role for role in REQUIRED_ROLES if role not in values]
        if missing:
            raise serializers.ValidationError(f"These roles cannot be removed: {', '.join(missing)}.")
        self._keep_used(values, "roles", User, "role", "users")
        return roles

    @staticmethod
    def _unique(options):
        values = [option["value"] for option in options]
        if len(values) != len(set(values)):
            raise serializers.ValidationError("Each value can only be listed once.")
        return values

    def _keep_used(self, values, field, model, column, plural):
        removed = [value for value in self.instance.values_of(field) if value not in values]
        for value in removed:
            count = model.objects.filter(**{column: value}).count()
            if count:
                raise serializers.ValidationError(f'Cannot remove "{value}": it is used by {count} {plural}.')

    def update(self, instance, validated_data):
        # The lists are stored as they are, not as related records.
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        return instance
