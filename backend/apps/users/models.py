from django.contrib.auth.models import AbstractUser
from django.contrib.auth.models import UserManager as DjangoUserManager
from django.db import models


class UserManager(DjangoUserManager):
    def create_superuser(self, username, email=None, password=None, **extra_fields):
        # `manage.py createsuperuser` must produce an account that passes the
        # role check, otherwise save() would strip its staff/superuser flags.
        extra_fields["role"] = User.ROLE_ADMIN
        return super().create_superuser(username, email, password, **extra_fields)


class User(AbstractUser):
    ROLE_ADMIN = "admin"
    # The initial roles. Admins change them in the settings (apps.app_settings).
    ROLE_CHOICES = [
        (ROLE_ADMIN, "Admin"),
        ("editor", "Editor"),
        ("user", "User"),
    ]

    role = models.CharField(max_length=20, default="user")
    # Email is a login identifier, so it has to identify exactly one account.
    email = models.EmailField("email address", unique=True)
    phone = models.CharField(max_length=30, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    # The login lockout: see lockout.py. The database has the defaults too, so that
    # code that does not know these fields can still create users.
    login_attempts = models.PositiveSmallIntegerField(default=0, db_default=0)
    is_lockout = models.BooleanField(default=False, db_default=False)
    lockout_until = models.DateTimeField(null=True, blank=True)

    objects = UserManager()

    class Meta:
        db_table = "users"
        ordering = ["-date_joined"]

    @property
    def is_admin(self):
        return self.role == self.ROLE_ADMIN

    def save(self, *args, **kwargs):
        # The role is the single source of truth for admin access, including
        # the Django admin site, which only looks at is_staff.
        self.is_staff = self.is_admin
        if not self.is_admin:
            self.is_superuser = False
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.username} ({self.role})"

    def to_dict(self):
        return {
            "id": self.id,
            "username": self.username,
            "role": self.role,
            "email": self.email,
            "first_name": self.first_name,
            "last_name": self.last_name,
            "phone": self.phone,
            "last_login": self.last_login.isoformat() if self.last_login else None,
            "date_joined": self.date_joined.isoformat(),
            "updated_at": self.updated_at.isoformat(),  # Include for consistency with serializer
        }
