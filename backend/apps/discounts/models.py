import secrets

from django.db import IntegrityError, models, transaction
from django.db.models import F, Q
from django.utils import timezone

# No 0/O or 1/I/L, which are mistaken for each other when a code is typed.
CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


def normalize_code(value):
    """Codes are written in capitals, and people add spaces: "ab12-cd34 " is AB12-CD34."""
    return "".join(str(value).split()).upper()


def not_expired():
    """Codes without a date never expire. The others work up to the end of their date."""
    return Q(expires_on__isnull=True) | Q(expires_on__gte=timezone.localdate())


def random_code():
    letters = "".join(secrets.choice(CODE_ALPHABET) for _ in range(8))
    return f"{letters[:4]}-{letters[4:]}"


class DiscountCode(models.Model):
    code = models.CharField(max_length=20, unique=True, editable=False)
    percentage = models.PositiveSmallIntegerField()
    # A community code has many uses; one for a single person has one.
    max_uses = models.PositiveIntegerField(default=1)
    # Goes down by one with every order that uses the code. The code is used up at zero.
    uses_left = models.PositiveIntegerField()
    # The last day the code works. Empty for a code that never expires.
    expires_on = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "discount_codes"
        ordering = ["-id"]

    STATUS_UNUSED = "unused"
    STATUS_USED = "used"

    @property
    def status(self):
        # An expired code counts as used, whatever uses it had left.
        return self.STATUS_USED if self.uses_left == 0 or self.is_expired else self.STATUS_UNUSED

    @property
    def is_expired(self):
        return self.expires_on is not None and self.expires_on < timezone.localdate()

    @classmethod
    def usable(cls):
        """The codes that an order can still take."""
        return cls.objects.filter(not_expired(), uses_left__gt=0)

    def __str__(self):
        return self.code

    @classmethod
    def create_random(cls, **fields):
        """Saves a code with a random name, trying again in the unlikely case that it exists."""
        fields.setdefault("uses_left", fields.get("max_uses", 1))
        while True:
            try:
                with transaction.atomic():
                    return cls.objects.create(code=random_code(), **fields)
            except IntegrityError:
                continue

    @classmethod
    def use(cls, code):
        """
        Takes one use of a code and returns it, or None if the code does not exist, is used up or has expired.
        It is one UPDATE, so two orders cannot both take the last use.
        """
        taken = cls.usable().filter(code=normalize_code(code)).update(uses_left=F("uses_left") - 1)
        return cls.objects.get(code=normalize_code(code)) if taken else None


class Announcement(models.Model):
    """One of the announcements that rotate in the bar of the home page."""

    class Type(models.TextChoices):
        DISCOUNTS = "discounts", "Discounts"
        INFO = "info", "Info"
        PARTNERSHIP = "partnership", "Partnership"

    type = models.CharField(max_length=20, choices=Type.choices, default=Type.DISCOUNTS)
    # In English, and its Spanish translation. Without one, the English text is shown to everyone.
    text = models.CharField(max_length=200)
    translation = models.CharField(max_length=200, blank=True)
    # A disabled one is kept, but not shown in the bar.
    enabled = models.BooleanField(default=True)

    class Meta:
        db_table = "announcements"
        ordering = ["id"]

    def __str__(self):
        return self.text
