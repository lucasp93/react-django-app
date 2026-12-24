from django.utils import timezone
from rest_framework import serializers

from ..app_settings.models import AppSettings
from ..orders.models import Order
from ..users.models import User
from .models import Announcement, DiscountCode, normalize_code

INVALID_CODE = "This code is not valid."
MAX_EMAIL_MESSAGE_LENGTH = 2000


def recipients():
    """Who a code can be emailed to: the registered accounts that are enabled and not admins."""
    return User.objects.filter(is_active=True).exclude(role=User.ROLE_ADMIN).exclude(email="").order_by("username")


def _not_past(date):
    if date < timezone.localdate():
        raise serializers.ValidationError("The date cannot be in the past.")
    return date


class DiscountCodeSerializer(serializers.ModelSerializer):
    """
    A code as the admin sees it. The username, email and order are those of its latest use:
    the username is empty when the client had no account (a guest).
    """

    status = serializers.CharField(read_only=True)
    username = serializers.CharField(read_only=True, allow_null=True, default=None)
    # The account's address, or the one written in the order of a guest.
    email = serializers.CharField(read_only=True, allow_null=True, default=None)
    order = serializers.SerializerMethodField()
    order_id = serializers.IntegerField(read_only=True, allow_null=True, default=None)
    percentage = serializers.IntegerField(min_value=1, max_value=100)
    max_uses = serializers.IntegerField(min_value=1, max_value=100000)
    uses_left = serializers.IntegerField(min_value=0, max_value=100000, required=False)
    # Only when creating: how many codes to make, all with the same percentage and uses.
    quantity = serializers.IntegerField(min_value=1, write_only=True, required=False)

    class Meta:
        model = DiscountCode
        fields = [
            "id", "code", "status", "username", "email", "percentage", "order", "order_id",
            "max_uses", "uses_left", "quantity", "expires_on", "created_at",
        ]
        read_only_fields = ["id", "code", "created_at"]

    def get_order(self, code) -> str | None:
        """Such as ORD-12."""
        order_id = getattr(code, "order_id", None)
        return f"{Order.NUMBER_PREFIX}{order_id}" if order_id else None

    def validate_quantity(self, value):
        limit = AppSettings.load().max_new_codes
        if value > limit:
            raise serializers.ValidationError(f"Ensure this value is less than or equal to {limit}.")
        return value

    def validate_expires_on(self, value):
        return _not_past(value) if value else value

    def validate(self, attrs):
        max_uses = attrs.get("max_uses", self.instance.max_uses if self.instance else None)
        uses_left = attrs.get("uses_left", self.instance.uses_left if self.instance else max_uses)
        if uses_left > max_uses:
            raise serializers.ValidationError({"uses_left": "Cannot be more than the total uses."})
        if self.instance and "quantity" in attrs:
            raise serializers.ValidationError({"quantity": "Only when creating."})
        if self.instance and "expires_on" in attrs:
            raise serializers.ValidationError({"expires_on": "Only when creating."})
        return attrs


class RecipientSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email"]


class SendCodesSerializer(serializers.Serializer):
    users = serializers.ListField(child=serializers.IntegerField(), allow_empty=False)
    message = serializers.CharField(max_length=MAX_EMAIL_MESSAGE_LENGTH)
    percentage = serializers.IntegerField(min_value=1, max_value=100)
    expires_on = serializers.DateField()

    def validate_users(self, ids):
        users = list(recipients().filter(pk__in=ids))
        if len(users) != len(set(ids)):
            raise serializers.ValidationError("Some users cannot receive codes. Reload the page and try again.")
        return users

    def validate_expires_on(self, value):
        return _not_past(value)


class ApplyCodeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=50)

    def validate_code(self, value):
        code = DiscountCode.usable().filter(code=normalize_code(value)).first()
        # Used up, expired and unknown codes get the same answer: it must not reveal which codes exist.
        if not code:
            raise serializers.ValidationError(INVALID_CODE)
        return code


class AnnouncementSerializer(serializers.ModelSerializer):
    # The model has a default only for the rows that existed before the types.
    type = serializers.ChoiceField(choices=Announcement.Type.choices)

    class Meta:
        model = Announcement
        fields = ["id", "type", "text", "translation", "enabled"]
