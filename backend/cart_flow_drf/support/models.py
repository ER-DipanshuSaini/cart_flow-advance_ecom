from django.conf import settings
from django.db import models
from orders.models import Order


class SupportTicket(models.Model):
    """Customer support ticket optionally linked to an order."""

    class Category(models.TextChoices):
        DELIVERY_DELAY = "Delivery Delay", "Delivery Delay"
        DAMAGED_DEFECTIVE = "Damaged / Defective Item", "Damaged / Defective Item"
        WRONG_ITEM = "Wrong Item / Size", "Wrong Item / Size"
        MISSING_ITEM = "Missing Item", "Missing Item"
        QUALITY_ISSUE = "Quality Issue", "Quality Issue"
        RETURN_EXCHANGE = "Return / Exchange Request", "Return / Exchange Request"
        REFUND_PAYMENT = "Refund / Payment Issue", "Refund / Payment Issue"
        ADDRESS_CONTACT = "Address / Contact Update", "Address / Contact Update"
        OTHER = "Other", "Other"

    class Status(models.TextChoices):
        OPEN = "Open", "Open"
        IN_PROGRESS = "In Progress", "In Progress"
        RESOLVED = "Resolved", "Resolved"
        CLOSED = "Closed", "Closed"

    ticket_number = models.CharField(
        max_length=20, unique=True, db_index=True, blank=True
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="support_tickets",
    )
    order = models.ForeignKey(
        Order,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tickets",
    )
    subject = models.CharField(max_length=200)
    category = models.CharField(
        max_length=40, choices=Category.choices, default=Category.OTHER
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.OPEN, db_index=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return f"{self.ticket_number} - {self.subject}"

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.ticket_number:
            self.ticket_number = f"TKT-{1000 + self.pk}"
            SupportTicket.objects.filter(pk=self.pk).update(
                ticket_number=self.ticket_number
            )


class TicketMessage(models.Model):
    """Threaded conversation message inside a support ticket."""

    ticket = models.ForeignKey(
        SupportTicket, on_delete=models.CASCADE, related_name="messages"
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="ticket_messages",
    )
    body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.ticket.ticket_number} ({self.sender_type})"

    @property
    def sender_type(self):
        return self.sender.user_type if self.sender else "system"


class TicketAttachment(models.Model):
    """Image or document attached to a ticket message."""

    message = models.ForeignKey(
        TicketMessage, on_delete=models.CASCADE, related_name="attachments"
    )
    file = models.FileField(upload_to="tickets/")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.file.name
