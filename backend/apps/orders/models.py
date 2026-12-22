from django.conf import settings
from django.db import models

from ..photos.models import Photo


class Order(models.Model):
    NUMBER_PREFIX = "ORD-"

    STATUS_PENDING = "pending"
    STATUS_COMPLETED = "completed"
    STATUS_CANCELLED = "cancelled"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_COMPLETED, "Completed"),
        (STATUS_CANCELLED, "Cancelled"),
    ]

    # Empty for orders placed without an account.
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="orders"
    )
    first_name = models.CharField(max_length=150)
    last_name = models.CharField(max_length=150)
    email = models.EmailField()
    phone = models.CharField(max_length=30)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    # What is paid, with the discount already taken off.
    total = models.DecimalField(max_digits=10, decimal_places=2)
    # The code that was used, if any. The text and percentage are copied, like the items, so that the
    # order stays the same when the code is edited or deleted (then `discount` is emptied).
    discount = models.ForeignKey(
        "discounts.DiscountCode", on_delete=models.SET_NULL, null=True, blank=True, related_name="orders"
    )
    discount_code = models.CharField(max_length=20, blank=True)
    discount_percent = models.PositiveSmallIntegerField(default=0)
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "orders"
        ordering = ["-id"]

    @property
    def number(self):
        return f"{self.NUMBER_PREFIX}{self.pk}"

    @property
    def subtotal(self):
        """The price of the photos, before the discount."""
        return self.total + self.discount_amount

    def __str__(self):
        return self.number


class OrderItem(models.Model):
    """
    A photo in an order. The name, image and price are copied so that the order
    stays the same when the photo is changed or deleted, or the prices change.
    """

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    photo = models.ForeignKey(Photo, on_delete=models.SET_NULL, null=True, related_name="+")
    photo_name = models.CharField(max_length=100)
    photo_url = models.URLField(max_length=200)
    size = models.CharField(max_length=20)

    class Orientation(models.TextChoices):
        PORTRAIT = "portrait", "Portrait"
        LANDSCAPE = "landscape", "Landscape"

    # Which way the print goes. Empty in orders placed before it was asked.
    orientation = models.CharField(max_length=10, choices=Orientation.choices, blank=True)
    unit_price = models.DecimalField(max_digits=8, decimal_places=2)
    quantity = models.PositiveSmallIntegerField()

    class Meta:
        db_table = "order_items"
        ordering = ["id"]

    @property
    def subtotal(self):
        return self.unit_price * self.quantity

    def __str__(self):
        return f"{self.quantity} x {self.photo_name} ({self.size})"
