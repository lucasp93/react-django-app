from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework.authtoken.models import Token
from rest_framework.validators import UniqueValidator

from ..users.models import User


def _unique_email_field(**kwargs):
    return serializers.EmailField(
        validators=[
            UniqueValidator(
                queryset=User.objects.all(),
                lookup="iexact",
                message="An account with this email already exists.",
            )
        ],
        **kwargs,
    )


class UserSerializer(serializers.ModelSerializer):
    """Admin-facing user management: the only serializer that can set a role."""

    role = serializers.ChoiceField(
        choices=User.ROLE_CHOICES,
        error_messages={"invalid_choice": "Invalid role. Must be one of: admin, editor, user"}
    )
    email = _unique_email_field()
    password = serializers.CharField(write_only=True, required=False, trim_whitespace=False)

    class Meta:
        model = User
        fields = ["id", "username", "role", "email", "first_name", "last_name", "phone", "password", "date_joined", "updated_at", "last_login"]
        read_only_fields = ["id", "date_joined", "updated_at", "last_login"]

    def validate_email(self, value):
        return value.lower()

    def validate_password(self, value):
        validate_password(value, self.instance)
        return value

    def validate(self, attrs):
        if self.instance is None and "password" not in attrs:
            raise serializers.ValidationError({"password": "This field is required."})
        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        for field, value in validated_data.items():
            setattr(instance, field, value)
        if password:
            instance.set_password(password)
        instance.save()
        if password:
            # A password change ends any session opened with the old password.
            Token.objects.filter(user=instance).delete()
        return instance


class RegisterSerializer(serializers.ModelSerializer):
    """Public sign-up. Deliberately has no role field: new accounts are 'user'."""

    email = _unique_email_field()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    class Meta:
        model = User
        fields = ["id", "username", "email", "password"]
        read_only_fields = ["id"]

    def validate_email(self, value):
        return value.lower()

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False)

    def validate(self, attrs):
        identifier = attrs["identifier"]
        account = (
            User.objects.filter(username=identifier).first()
            or User.objects.filter(email__iexact=identifier).first()
        )
        # An unknown identifier still goes through authenticate(), so that it
        # costs the same password hash as a known one.
        user = authenticate(
            request=self.context.get("request"),
            username=account.username if account else identifier,
            password=attrs["password"],
        )
        if user is None:
            raise serializers.ValidationError("Invalid username/email or password.")
        attrs["user"] = user
        return attrs
