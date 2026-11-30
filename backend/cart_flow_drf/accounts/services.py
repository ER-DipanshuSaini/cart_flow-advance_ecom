from datetime import timedelta
import random

from django.core import signing
from django.db.models import F
from django.utils import timezone

from .models import EmailOTP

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
    """Issues a 6-digit OTP if cooldown has elapsed. Returns (ok, payload_or_error, retry_after)."""
    now = timezone.now()
    otp_record, created = EmailOTP.objects.get_or_create(
        user=user,
        purpose=purpose,
        defaults={
            "code": random.randint(100000, 999999),
            "send_count": 0,
            "expires_at": now,
        },
    )

    if not created and otp_record.send_count > 0:
        cooldown = _get_cooldown_seconds(otp_record.send_count)
        elapsed = (now - otp_record.updated_at).total_seconds()
        remaining = max(0, int(cooldown - elapsed))
        if remaining > 0:
            return (
                False,
                f"Please wait {format_wait_time(remaining)} before requesting another OTP.",
                remaining,
            )

    next_count = (
        1
        if otp_record.send_count >= len(COOLDOWN_STEPS_SECONDS)
        else otp_record.send_count + 1
    )
    otp_record.code = random.randint(100000, 999999)
    otp_record.send_count = next_count
    otp_record.attempts = 0
    otp_record.is_verified = False
    otp_record.expires_at = now + timedelta(minutes=OTP_EXPIRY_MINUTES)
    otp_record.save()

    next_cooldown = _get_cooldown_seconds(next_count)
    print(
        f"\n[CartFlow OTP] Purpose: {purpose} | Email: {user.email} | "
        f"Code: {otp_record.code} | Next Cooldown: {next_cooldown}s\n"
    )
    return (
        True,
        {
            "email": user.email,
            "purpose": purpose,
            "cooldown_seconds": next_cooldown,
            "expires_in_seconds": OTP_EXPIRY_MINUTES * 60,
        },
        0,
    )


def verify_user_otp(user, purpose, raw_code):
    """Verifies a 6-digit OTP for a user. Returns (ok, otp_record_or_error)."""
    otp_record = EmailOTP.objects.filter(user=user, purpose=purpose).first()
    if not otp_record:
        return False, "Please request an OTP first."
    if timezone.now() > otp_record.expires_at:
        return False, "OTP has expired. Please request a new one."
    if otp_record.attempts >= MAX_VERIFY_ATTEMPTS:
        return False, "Too many failed attempts. Please request a new OTP."

    if int(raw_code) != otp_record.code:
        # QuerySet.update() avoids touching EmailOTP.updated_at (cooldown anchor)
        EmailOTP.objects.filter(pk=otp_record.pk).update(attempts=F("attempts") + 1)
        return False, "Invalid OTP code."

    EmailOTP.objects.filter(pk=otp_record.pk).update(is_verified=True)
    return True, otp_record


def make_password_reset_token(user):
    return signing.dumps({"user_id": user.pk}, salt=RESET_TOKEN_SALT)


def read_password_reset_token(token):
    try:
        data = signing.loads(token, salt=RESET_TOKEN_SALT, max_age=RESET_TOKEN_MAX_AGE)
        return data.get("user_id")
    except signing.BadSignature:
        return None
