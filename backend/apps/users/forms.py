from django.contrib.admin.forms import AdminAuthenticationForm
from django.core.exceptions import ValidationError

from .lockout import locked_message, seconds_locked


class AdminLoginForm(AdminAuthenticationForm):
    """The login of the Django admin site, telling when it is locked."""

    def get_invalid_login_error(self):
        seconds = seconds_locked(self.cleaned_data["username"])
        if seconds:
            return ValidationError(locked_message(seconds), code="locked")
        return super().get_invalid_login_error()
