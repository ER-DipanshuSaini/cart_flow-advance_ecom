from django.conf import settings
from django.db import models

from catalog.models import ProductVariant


class CartItem(models.Model):
    """Line item inside an authenticated customer's shopping cart."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="cart_items",
    )
    variant = models.ForeignKey(ProductVariant, on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "variant"],
                name="unique_user_cart_variant",
            )
        ]

    def __str__(self):
        return f"{self.variant} x {self.quantity}"

    @property
    def unit_price(self):
        return self.variant.effective_price

    @property
    def line_total(self):
        return self.unit_price * self.quantity
