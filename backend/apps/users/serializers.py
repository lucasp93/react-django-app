from copy import copy

from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework.authtoken.models import Token
from rest_framework.exceptions import Throttled
from rest_framework.validators import UniqueValidator

from ..app_settings.models import AppSettings
from ..users.lockout import clear, locked_message, seconds_locked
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


def _check_username(username, email):
    """A username can only look like an email if it is the account's own one."""
    if "@" in username and username.lower() != email.lower():
        raise serializers.ValidationError(
            {"username": ["A username can only contain @ if it is the same as your email."]}
        )


def _check_password(password, data, instance=None):
    """Runs the password validators against the account as it is about to be saved."""
    user = copy(instance) if instance else User()
    for field in ("username", "email", "first_name", "last_name"):
        value = data.get(field)
        if isinstance(value, str):
            # Not validated yet, and comparing a huge value would be slow.
            setattr(user, field, value[: User._meta.get_field(field).max_length])
    validate_password(password, user)


class UserSerializer(serializers.ModelSerializer):
    """Admin-facing user management: the only serializer that can set a role."""

    role = serializers.CharField(help_text="A role of the settings, such as `user`.")
    email = _unique_email_field()
    password = serializers.CharField(write_only=True, required=False, trim_whitespace=False)

    class Meta:
        model = User
        fields = ["id", "username", "role", "email", "first_name", "last_name", "phone", "password", "date_joined", "updated_at", "last_login"]
        read_only_fields = ["id", "date_joined", "updated_at", "last_login"]

    def validate_role(self, value):
        roles = AppSettings.load().values_of("roles")
        if value not in roles:
            raise serializers.ValidationError(f"Invalid role. Must be one of: {', '.join(roles)}")
        return value

    def validate_email(self, value):
        return value.lower()

    def validate_password(self, value):
        _check_password(value, self.initial_data, self.instance)
        return value

    def validate(self, attrs):
        if self.instance is None and "password" not in attrs:
            raise serializers.ValidationError({"password": "This field is required."})
        username = attrs.get("username")
        # Only when it changes, so that existing accounts can still be edited.
        if username and (self.instance is None or username != self.instance.username):
            _check_username(username, attrs["email"] if "email" in attrs else self.instance.email)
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
        # Only what was edited: a login or a password reset may have changed the rest meanwhile.
        changed = [*validated_data, "updated_at"]
        if "role" in validated_data:
            changed += ["is_staff", "is_superuser"]  # They follow the role.
        if password:
            changed.append("password")
        instance.save(update_fields=changed)
        if password:
            # A password change ends any session opened with the old password.
            Token.objects.filter(user=instance).delete()
            # So that an admin can let a locked-out user in.
            clear(instance)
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
        _check_password(value, self.initial_data)
        return value

    def validate(self, attrs):
        _check_username(attrs["username"], attrs["email"])
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False)

    def validate(self, attrs):
        identifier = attrs["identifier"]
        accounts = [
            *User.objects.filter(email__iexact=identifier),
            *User.objects.filter(username=identifier),
        ]
        if not accounts:
            kind = "email" if "@" in identifier else "username"
            raise serializers.ValidationError(f"No account exists with this {kind}.")
        # The identifier can be the email of one account and the username of another:
        # the password decides, so that neither can lock the other out.
        usernames = dict.fromkeys(account.username for account in accounts)
        request = self.context.get("request")
        attempts = (authenticate(request=request, username=name, password=attrs["password"]) for name in usernames)
        user = next((match for match in attempts if match), None)
        if user is None:
            waits = [seconds_locked(name) for name in usernames]
            if all(waits):
                locked = Throttled(detail=locked_message(min(waits)))
                locked.wait = min(waits)  # For Retry-After. As an argument, it would be added to the message.
                raise locked
            if any(account.is_active for account in accounts):
                raise serializers.ValidationError("Incorrect password.")
            # A disabled account: the password may well be right.
            raise serializers.ValidationError("Invalid username/email or password.")
        attrs["user"] = user
        return attrs


class PasswordResetSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField(max_length=64)
    token = serializers.CharField(max_length=128)
    password = serializers.CharField(trim_whitespace=False)
