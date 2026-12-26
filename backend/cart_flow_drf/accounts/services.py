from datetime import timedelta
import random

from django.contrib.auth.password_validation import validate_password
from django.core import signing
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework_simplejwt.tokens import RefreshToken

from .models import EmailOTP, User

# 30s, 2m, 5m, 10m, 30m, 1h, 1d, 7d, 30d -> then resets to normal cycle
COOLDOWN_STEPS_SECONDS = (
    30,
    120,
    300,
    600,
    1800,
    3600,
    86400,
    604800,
    2592000,
)
OTP_EXPIRY_MINUTES = 10
MAX_VERIFY_ATTEMPTS = 5
RESET_TOKEN_SALT = "cartflow.password_reset"
RESET_TOKEN_MAX_AGE = 600  # 10 minutes


class ServiceError(Exception):
    """Domain error carrying HTTP status and optional structured errors."""

    def __init__(self, message, status_code=status.HTTP_400_BAD_REQUEST, errors=None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.errors = errors


def format_wait_time(seconds):
    if seconds >= 86400:
        days = (seconds + 86399) // 86400
        return f"{days} day{'s' if days > 1 else ''}"
    if seconds >= 3600:
        hours = (seconds + 3599) // 3600
        return f"{hours} hour{'s' if hours > 1 else ''}"
    if seconds >= 60:
        mins = (seconds + 59) // 60
        return f"{mins} min"
    return f"{seconds}s"


def _get_cooldown_seconds(send_count):
    if send_count <= 0:
        return 0
    idx = min(send_count - 1, len(COOLDOWN_STEPS_SECONDS) - 1)
    return COOLDOWN_STEPS_SECONDS[idx]


def issue_user_otp(user, purpose):
    """Creates a new OTP row per request while enforcing progressive resend cooldown."""
    now = timezone.now()
    latest = EmailOTP.objects.filter(user=user, purpose=purpose).first()

    if latest and not latest.is_verified and latest.send_count > 0:
        cooldown = _get_cooldown_seconds(latest.send_count)
        elapsed = (now - latest.created_at).total_seconds()
        remaining = max(0, int(cooldown - elapsed))
        if remaining > 0:
            raise ServiceError(
                message=f"Please wait {format_wait_time(remaining)} before requesting another OTP.",
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                errors={"retry_after_seconds": remaining},
            )

    if not latest or latest.is_verified or latest.send_count >= len(COOLDOWN_STEPS_SECONDS):
        next_count = 1
    else:
        next_count = latest.send_count + 1

    otp_record = EmailOTP.objects.create(
        user=user,
        purpose=purpose,
        code=random.randint(100000, 999999),
        send_count=next_count,
        expires_at=now + timedelta(minutes=OTP_EXPIRY_MINUTES),
    )

    next_cooldown = _get_cooldown_seconds(next_count)
    print(
        f"\n[CartFlow OTP] Purpose: {purpose} | Email: {user.email} | "
        f"Code: {otp_record.code} | Next Cooldown: {next_cooldown}s\n"
    )
    return {
        "email": user.email,
        "purpose": purpose,
        "cooldown_seconds": next_cooldown,
        "expires_in_seconds": OTP_EXPIRY_MINUTES * 60,
    }


def verify_user_otp(user, purpose, raw_code, mark_used=False):
    """Verifies the latest unverified OTP for a user without deleting audit history."""
    otp_record = EmailOTP.objects.filter(user=user, purpose=purpose).first()
    if not otp_record or otp_record.is_used:
        raise ServiceError("Please request an OTP first.", errors={"otp": ["Please request an OTP first."]})
    if otp_record.is_verified:
        msg = "This OTP has already been verified. Please request a new one."
        raise ServiceError(msg, errors={"otp": [msg]})
    if timezone.now() > otp_record.expires_at:
        msg = "OTP has expired. Please request a new one."
        raise ServiceError(msg, errors={"otp": [msg]})
    if otp_record.attempts >= MAX_VERIFY_ATTEMPTS:
        msg = "Too many failed attempts. Please request a new OTP."
        raise ServiceError(msg, errors={"otp": [msg]})

    if int(raw_code) != otp_record.code:
        EmailOTP.objects.filter(pk=otp_record.pk).update(attempts=F("attempts") + 1)
        raise ServiceError("Invalid OTP code.", errors={"otp": ["Invalid OTP code."]})

    EmailOTP.objects.filter(pk=otp_record.pk).update(
        is_verified=True,
        is_used=mark_used,
    )
    return otp_record


def register_unverified_customer(data):
    """Creates or updates an unverified customer account and issues a registration OTP."""
    email = data["email"]
    password = data["password"]
    fields = {
        "first_name": data["first_name"],
        "last_name": data.get("last_name", ""),
        "phone": data.get("phone", ""),
    }

    with transaction.atomic():
        user = User.objects.filter(email=email).first()
        if user and user.status != User.AccountStatus.UNVERIFIED:
            raise ServiceError(
                "An account with this email already exists.",
                errors={"email": ["An account with this email already exists."]},
            )
        if user:
            for attr, val in fields.items():
                setattr(user, attr, val)
            user.set_password(password)
            user.save()
        else:
            user = User.objects.create_user(
                email=email,
                password=password,
                user_type=User.UserType.CUSTOMER,
                status=User.AccountStatus.UNVERIFIED,
                **fields,
            )

    return issue_user_otp(user, EmailOTP.Purpose.REGISTER)


def resend_register_otp(email):
    user = User.objects.filter(
        email=email, status=User.AccountStatus.UNVERIFIED
    ).first()
    if not user:
        raise ServiceError(
            "No unverified registration found for this email.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return issue_user_otp(user, EmailOTP.Purpose.REGISTER)


def verify_register_otp(email, otp):
    user = User.objects.filter(
        email=email, status=User.AccountStatus.UNVERIFIED
    ).first()
    if not user:
        raise ServiceError(
            "No unverified registration found for this email.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    verify_user_otp(user, EmailOTP.Purpose.REGISTER, otp, mark_used=True)
    user.status = User.AccountStatus.ACTIVE
    user.save(update_fields=["status", "updated_at"])
    return user


def send_forgot_password_otp(email):
    user = User.objects.filter(
        email=email, user_type=User.UserType.CUSTOMER
    ).first()
    if not user:
        raise ServiceError(
            "No customer account found with this email.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    if user.status != User.AccountStatus.ACTIVE:
        raise ServiceError(
            "This account is not active. Contact support.",
            status_code=status.HTTP_403_FORBIDDEN,
        )
    return issue_user_otp(user, EmailOTP.Purpose.FORGOT_PASSWORD)


def verify_forgot_password_otp(email, otp):
    user = User.objects.filter(
        email=email,
        user_type=User.UserType.CUSTOMER,
        status=User.AccountStatus.ACTIVE,
    ).first()
    if not user:
        raise ServiceError(
            "No active customer account found with this email.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    verify_user_otp(user, EmailOTP.Purpose.FORGOT_PASSWORD, otp)
    return signing.dumps({"user_id": user.pk}, salt=RESET_TOKEN_SALT)


def reset_customer_password(reset_token, new_password):
    try:
        payload = signing.loads(
            reset_token, salt=RESET_TOKEN_SALT, max_age=RESET_TOKEN_MAX_AGE
        )
        user_id = payload.get("user_id")
    except signing.BadSignature as exc:
        raise ServiceError(
            "Reset session is invalid or expired. Please verify OTP again."
        ) from exc

    user = User.objects.filter(pk=user_id, user_type=User.UserType.CUSTOMER).first()
    otp_record = EmailOTP.objects.filter(
        user=user,
        purpose=EmailOTP.Purpose.FORGOT_PASSWORD,
        is_verified=True,
        is_used=False,
    ).first()
    if not user or not otp_record:
        raise ServiceError(
            "Reset session is invalid or expired. Please verify OTP again."
        )

    try:
        validate_password(new_password, user=user)
    except ValidationError as exc:
        raise ServiceError(str(exc.detail[0]), errors={"new_password": exc.detail}) from exc

    with transaction.atomic():
        user.set_password(new_password)
        user.save(update_fields=["password", "updated_at"])
        otp_record.is_used = True
        otp_record.save(update_fields=["is_used"])


def issue_jwt_tokens(user):
    user.touch_last_active()
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


def is_protected_super_admin(user):
    if (
        user.admin_role == User.AdminRole.SUPER_ADMIN
        and user.status == User.AccountStatus.ACTIVE
    ):
        active_count = User.objects.filter(
            user_type=User.UserType.ADMIN,
            admin_role=User.AdminRole.SUPER_ADMIN,
            status=User.AccountStatus.ACTIVE,
        ).count()
        return active_count <= 1
    return False


def get_customer_dashboard_counts(user):
    """Return independent dashboard counts and total spent for a customer."""
    from django.db.models import Count, Q, Sum

    from catalog.models import WishlistItem
    from orders.models import Order
    from support.models import SupportTicket

    from .models import CustomerAddress

    orders_agg = Order.objects.filter(user=user).aggregate(
        count=Count("id"),
        total_spent=Sum("total", filter=~Q(status=Order.Status.CANCELLED)),
    )
    return {
        "orders_count": int(orders_agg["count"] or 0),
        "total_spent": f"{orders_agg['total_spent'] or 0:.2f}",
        "wishlist_count": WishlistItem.objects.filter(user=user).count(),
        "addresses_count": CustomerAddress.objects.filter(user=user).count(),
        "tickets_count": SupportTicket.objects.filter(user=user).count(),
    }


def get_admin_sidebar_counts():
    """Return lightweight badge counts for the admin console sidebar."""
    from orders.models import Order
    from support.models import SupportTicket

    return {
        "pending_orders_count": Order.objects.filter(
            status__in=[Order.Status.CONFIRMED, Order.Status.PACKAGE]
        ).count(),
        "open_tickets_count": SupportTicket.objects.filter(
            status__in=[
                SupportTicket.Status.OPEN,
                SupportTicket.Status.IN_PROGRESS,
            ]
        ).count(),
    }
