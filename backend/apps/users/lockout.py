"""The login lockout, kept in three fields of User."""

import math

from django.conf import settings
from django.db.models import Q
from django.utils import timezone

from .models import User

CLEARED = {"login_attempts": 0, "is_lockout": False, "lockout_until": None}


def release_expired():
    """
    Clears the lockouts whose time is over. It runs on every login, so that no
    scheduled task is needed.
    """
    over = Q(lockout_until__lte=timezone.now()) | Q(lockout_until__isnull=True)
    User.objects.filter(over, is_lockout=True).update(**CLEARED)


def record_failure(user):
    """`user` has to be read with its row locked, for the count to be exact."""
    values = {"login_attempts": user.login_attempts + 1}
    if values["login_attempts"] >= settings.AUTH_MAX_FAILED_LOGINS:
        values.update(is_lockout=True, lockout_until=timezone.now() + settings.AUTH_LOCKOUT)
    User.objects.filter(pk=user.pk).update(**values)


def clear(user):
    User.objects.filter(pk=user.pk).update(**CLEARED)


def seconds_locked(username):
    """How long until the login can be tried again, or 0 if it can now."""
    user = User.objects.filter(username=username, is_lockout=True, lockout_until__isnull=False).first()
    if not user:
        return 0
    return max(math.ceil((user.lockout_until - timezone.now()).total_seconds()), 1)


def locked_message(seconds):
    minutes = math.ceil(seconds / 60)
    return f"Too many failed attempts. Try again in {minutes} minute{'' if minutes == 1 else 's'}."
