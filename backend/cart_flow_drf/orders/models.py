from accounts.models import CustomerAddress
from catalog.models import Product, ProductVariant
from django.conf import settings
from django.db import models


class Order(models.Model):
    """Customer order with protected delivery address, payment status, and totals."""

    class PaymentMethod(models.TextChoices):
        ONLINE = "Online", "Online"
        COD = "COD", "COD"

    class PaymentStatus(models.TextChoices):
        PAID = "Paid", "Paid"
        PENDING = "Pending", "Pending"
        REFUNDED = "Refunded", "Refunded"

    class Status(models.TextChoices):
        CONFIRMED = "Confirmed", "Order Confirmed"
        PACKAGE = "Package", "Package"
        DISPATCH = "Dispatch", "Dispatch"
        DELIVERED = "Delivered", "Delivered"
        RETURN_INITIATED = "Return Initiated", "Return Initiated"
        RETURN_PICKUP = "Return Pickup", "Return Pickup"
        RETURN_COMPLETE = "Return Complete", "Return Complete"
        CANCELLED = "Cancelled", "Cancelled"

    order_number = models.CharField(
        max_length=24, unique=True, db_index=True, blank=True
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="orders",
    )
    address = models.ForeignKey(
        CustomerAddress,
        on_delete=models.PROTECT,
        related_name="orders",
    )

    payment_method = models.CharField(
        max_length=16,
        choices=PaymentMethod.choices,
        default=PaymentMethod.ONLINE,
    )
    payment_status = models.CharField(
        max_length=16,
        choices=PaymentStatus.choices,
        default=PaymentStatus.PENDING,
        db_index=True,
    )
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.CONFIRMED,
        db_index=True,
    )

    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    shipping_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tax = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=10, decimal_places=2)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.order_number} ({self.status})"

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.order_number:
            self.order_number = f"CF-{10000 + self.pk}"
            Order.objects.filter(pk=self.pk).update(order_number=self.order_number)


class OrderItem(models.Model):
    """Immutable product snapshot inside an order."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(
        Product, on_delete=models.SET_NULL, null=True, blank=True
    )
    variant = models.ForeignKey(
        ProductVariant, on_delete=models.SET_NULL, null=True, blank=True
    )

    product_title = models.CharField(max_length=200)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField(default=1)

    def __str__(self):
        return f"{self.order.order_number} - {self.product_title} x {self.quantity}"

    @property
    def line_total(self):
        return self.unit_price * self.quantity


class OrderTimelineEvent(models.Model):
    """Chronological tracking / status history for an order."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="timeline")
    title = models.CharField(max_length=140)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.order.order_number} - {self.title}"


class OrderPayment(models.Model):
    """Payment transaction record linked to an order."""

    class Gateway(models.TextChoices):
        COD = "COD", "Cash on Delivery (COD)"
        RAZORPAY = "Razorpay", "Razorpay"
        CASHFREE = "Cashfree", "Cashfree"

    class Status(models.TextChoices):
        PENDING = "Pending", "Pending"
        CAPTURED = "Captured", "Captured"
        FAILED = "Failed", "Failed"
        REFUNDED = "Refunded", "Refunded"

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="payments")
    gateway = models.CharField(
        max_length=24, choices=Gateway.choices, default=Gateway.COD
    )
    transaction_id = models.CharField(max_length=80, unique=True, db_index=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=8, default="INR")
    method_label = models.CharField(max_length=64, blank=True, default="")
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    gateway_response = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.order.order_number} - {self.gateway} ({self.transaction_id})"
