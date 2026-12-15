from asgiref.sync import sync_to_async
from django.contrib.auth.backends import ModelBackend
from django.db import transaction

from . import lockout
from .models import User


class LockoutBackend(ModelBackend):
    """
    Username and password login with a lockout. It is here, and not in LoginView,
    so that it also protects the Django admin site and any future login.
    """

    def authenticate(self, request, username=None, password=None, **kwargs):
        if username is None or password is None:
            return None
        lockout.release_expired()
        with transaction.atomic():
            # Attempts on one account take turns, so that simultaneous ones cannot get more than the limit.
            account = User.objects.select_for_update(no_key=True).filter(username=username).first()
            if account and account.is_lockout:
                return None
            user = super().authenticate(request, username, password, **kwargs)
            if account and not user:
                lockout.record_failure(account)
            elif account and account.login_attempts:
                lockout.clear(account)
        return user

    async def aauthenticate(self, request, username=None, password=None, **kwargs):
        # ModelBackend has its own async version, which would skip the lockout.
        return await sync_to_async(self.authenticate)(request, username, password, **kwargs)
