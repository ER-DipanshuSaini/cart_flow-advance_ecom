from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.db import models, transaction
from django.utils import timezone

from .managers import UserManager


class User(AbstractBaseUser, PermissionsMixin):
    """Unified user model supporting both storefront customers and admin staff."""

    class UserType(models.TextChoices):
        CUSTOMER = "customer", "Customer"
        ADMIN = "admin", "Admin"
        SUPER_ADMIN = "super_admin", "Super Admin"

    class AdminRole(models.TextChoices):
        SUPER_ADMIN = "Super Admin", "Super Admin"
        CATALOG_MANAGER = "Catalog Manager", "Catalog Manager"
        ORDERS_LOGISTICS = "Orders & Logistics", "Orders & Logistics"
        SUPPORT_LEAD = "Support Lead", "Support Lead"

    class AccountStatus(models.TextChoices):
        UNVERIFIED = "Unverified", "Unverified"
        ACTIVE = "Active", "Active"
        INACTIVE = "Inactive", "Inactive"
        SUSPENDED = "Suspended", "Suspended"

    email = models.EmailField(unique=True, db_index=True)
    first_name = models.CharField(max_length=80)
    last_name = models.CharField(max_length=80, blank=True)
    phone = models.CharField(max_length=24, blank=True)
    profile_pic = models.ImageField(upload_to="avatars/", blank=True, null=True)

    user_type = models.CharField(
        max_length=20,
        choices=UserType.choices,
        default=UserType.CUSTOMER,
        db_index=True,
    )
    admin_role = models.CharField(
        max_length=40,
        choices=AdminRole.choices,
        blank=True,
        null=True,
    )
    status = models.CharField(
        max_length=20,
        choices=AccountStatus.choices,
        default=AccountStatus.ACTIVE,
        db_index=True,
    )
    last_active = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name", "last_name"]

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.full_name} <{self.email}>"

    @property
    def is_active(self):
        return self.status == self.AccountStatus.ACTIVE

    @property
    def is_staff(self):
        return self.user_type == self.UserType.SUPER_ADMIN

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip() or self.email

    @property
    def avatar_initials(self):
        first = (self.first_name or "").strip()[:1]
        last = (self.last_name or "").strip()[:1]
        return (first + last).upper() or self.email[:1].upper()

    def touch_last_active(self):
        self.last_active = timezone.now()
        self.save(update_fields=["last_active"])


class CustomerAddress(models.Model):
    """Saved delivery addresses for a customer account."""

    class Label(models.TextChoices):
        HOME = "Home", "Home"
        OFFICE = "Office", "Office"
        OTHER = "Other", "Other"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="addresses")
    label = models.CharField(max_length=20, choices=Label.choices, default=Label.HOME)
    full_name = models.CharField(max_length=120)
    phone = models.CharField(max_length=24)
    line1 = models.CharField(max_length=255)
    line2 = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=80)
    state = models.CharField(max_length=80)
    pincode = models.CharField(max_length=12)
    country = models.CharField(max_length=60, default="India")
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_default", "-updated_at"]

    def __str__(self):
        return f"{self.label} - {self.full_name} ({self.city})"

    def save(self, *args, **kwargs):
        with transaction.atomic():
            if self.is_default:
                CustomerAddress.objects.filter(user=self.user, is_default=True).exclude(
                    pk=self.pk
                ).update(is_default=False)
            elif (
                not CustomerAddress.objects.filter(user=self.user)
                .exclude(pk=self.pk)
                .exists()
            ):
                self.is_default = True
            super().save(*args, **kwargs)


class EmailOTP(models.Model):
    """Email OTP linked to a user for registration or password reset."""

    class Purpose(models.TextChoices):
        REGISTER = "register", "Register"
        FORGOT_PASSWORD = "forgot_password", "Forgot Password"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="otps")
    purpose = models.CharField(max_length=24, choices=Purpose.choices, db_index=True)
    code = models.PositiveIntegerField()
    send_count = models.PositiveIntegerField(default=0)
    attempts = models.PositiveIntegerField(default=0)
    is_verified = models.BooleanField(default=False)
    expires_at = models.DateTimeField()
    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "purpose"],
                name="unique_user_otp_purpose",
            )
        ]

    def __str__(self):
        return f"{self.user.email} ({self.purpose})"
