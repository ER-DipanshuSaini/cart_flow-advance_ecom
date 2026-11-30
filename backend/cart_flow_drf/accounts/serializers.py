from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import CustomerAddress, EmailOTP, User
from .services import read_password_reset_token


class UserSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()
    avatar_initials = serializers.ReadOnlyField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "avatar_initials",
            "phone",
            "profile_pic",
            "user_type",
            "admin_role",
            "status",
            "last_active",
            "created_at",
        ]
        read_only_fields = fields


class EmailOnlySerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        return value.strip().lower()


class VerifyOTPSerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp = serializers.IntegerField(min_value=100000, max_value=999999)

    def validate_email(self, value):
        return value.strip().lower()


class ResetPasswordSerializer(serializers.Serializer):
    reset_token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, min_length=6)
    confirm_password = serializers.CharField(write_only=True, min_length=6)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError(
                {"confirm_password": ["Passwords do not match."]}
            )
        user_id = read_password_reset_token(attrs["reset_token"])
        if not user_id:
            raise serializers.ValidationError(
                "Reset session is invalid or expired. Please verify OTP again."
            )
        user = User.objects.filter(
            pk=user_id, user_type=User.UserType.CUSTOMER
        ).first()
        otp_record = EmailOTP.objects.filter(
            user=user,
            purpose=EmailOTP.Purpose.FORGOT_PASSWORD,
            is_verified=True,
        ).first()
        if not user or not otp_record:
            raise serializers.ValidationError(
                "Reset session is invalid or expired. Please verify OTP again."
            )
        validate_password(attrs["new_password"], user=user)
        attrs["user"] = user
        attrs["otp_record"] = otp_record
        return attrs


class CustomerRegisterSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=80)
    last_name = serializers.CharField(
        max_length=80, required=False, allow_blank=True, default=""
    )
    email = serializers.EmailField()
    phone = serializers.CharField(
        max_length=24, required=False, allow_blank=True, default=""
    )
    password = serializers.CharField(write_only=True, min_length=6)
    confirm_password = serializers.CharField(write_only=True, min_length=6)

    def validate_email(self, value):
        clean_email = value.strip().lower()
        existing = User.objects.filter(email=clean_email).first()
        if existing and existing.status != User.AccountStatus.UNVERIFIED:
            raise serializers.ValidationError(
                "An account with this email already exists."
            )
        return clean_email

    def validate(self, attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError(
                {"confirm_password": ["Passwords do not match."]}
            )
        validate_password(attrs["password"])
        return attrs

    def create(self, validated_data):
        validated_data.pop("confirm_password")
        password = validated_data.pop("password")
        email = validated_data["email"]
        existing = User.objects.filter(
            email=email, status=User.AccountStatus.UNVERIFIED
        ).first()
        if existing:
            for attr, val in validated_data.items():
                setattr(existing, attr, val)
            existing.set_password(password)
            existing.save()
            return existing

        return User.objects.create_user(
            password=password,
            user_type=User.UserType.CUSTOMER,
            status=User.AccountStatus.UNVERIFIED,
            **validated_data,
        )


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        email = attrs["email"].strip().lower()
        password = attrs["password"]
        expected_user_type = self.context.get("expected_user_type")

        user = authenticate(
            request=self.context.get("request"), username=email, password=password
        )
        if not user:
            raise serializers.ValidationError("Invalid email or password.")

        if expected_user_type and user.user_type != expected_user_type:
            raise serializers.ValidationError(
                "Account is not authorized for this portal."
            )

        if user.status == User.AccountStatus.UNVERIFIED:
            raise serializers.ValidationError(
                "Account is not verified. Please verify your email OTP."
            )
        if user.status == User.AccountStatus.SUSPENDED:
            raise serializers.ValidationError(
                "This account is suspended. Contact support."
            )
        if user.status != User.AccountStatus.ACTIVE:
            raise serializers.ValidationError("This account is inactive.")

        attrs["user"] = user
        return attrs


class ProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["first_name", "last_name", "phone", "profile_pic"]


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=6)
    confirm_password = serializers.CharField(write_only=True, min_length=6)

    def validate_current_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError(
                {"confirm_password": ["Passwords do not match."]}
            )
        validate_password(attrs["new_password"], user=self.context["request"].user)
        return attrs


class CustomerAddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerAddress
        fields = [
            "id",
            "label",
            "full_name",
            "phone",
            "line1",
            "line2",
            "city",
            "state",
            "pincode",
            "country",
            "is_default",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class AdminUserManageSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True, required=False, allow_blank=True, min_length=6
    )
    confirm_password = serializers.CharField(
        write_only=True, required=False, allow_blank=True
    )
    full_name = serializers.ReadOnlyField()
    avatar_initials = serializers.ReadOnlyField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "avatar_initials",
            "phone",
            "profile_pic",
            "admin_role",
            "status",
            "last_active",
            "created_at",
            "password",
            "confirm_password",
        ]
        read_only_fields = ["id", "last_active", "created_at"]

    def validate_email(self, value):
        clean_email = value.strip().lower()
        qs = User.objects.filter(email=clean_email)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )
        return clean_email

    def validate(self, attrs):
        password = attrs.get("password", "")
        confirm_password = attrs.get("confirm_password", "")

        if not self.instance and not password:
            raise serializers.ValidationError(
                {"password": ["Password is required when creating an admin."]}
            )

        if password or confirm_password:
            if len(password) < 6:
                raise serializers.ValidationError(
                    {"password": ["Password must be at least 6 characters."]}
                )
            if password != confirm_password:
                raise serializers.ValidationError(
                    {"confirm_password": ["Passwords do not match."]}
                )
            validate_password(password, user=self.instance)

        if self.instance:
            next_role = attrs.get("admin_role", self.instance.admin_role)
            next_status = attrs.get("status", self.instance.status)
            if self._is_protected_super_admin(self.instance) and (
                next_role != User.AdminRole.SUPER_ADMIN
                or next_status != User.AccountStatus.ACTIVE
            ):
                raise serializers.ValidationError(
                    "Cannot demote or change status of the last active Super Admin."
                )
        return attrs

    @staticmethod
    def _is_protected_super_admin(user):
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

    def create(self, validated_data):
        validated_data.pop("confirm_password", None)
        password = validated_data.pop("password")
        return User.objects.create_admin_user(password=password, **validated_data)

    def update(self, instance, validated_data):
        validated_data.pop("confirm_password", None)
        validated_data.pop("email", None)  # email stays immutable after creation
        password = validated_data.pop("password", "")
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class AdminCustomerDetailSerializer(UserSummarySerializer):
    addresses = CustomerAddressSerializer(many=True, read_only=True)

    class Meta(UserSummarySerializer.Meta):
        fields = UserSummarySerializer.Meta.fields + ["addresses"]
