from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView

from config.responses import api_error, api_success

from .models import CustomerAddress, EmailOTP, User
from .permissions import IsActiveAdminUser, IsActiveCustomer, IsSuperAdmin
from .serializers import (
    AdminCustomerDetailSerializer,
    AdminUserManageSerializer,
    ChangePasswordSerializer,
    CustomerAddressSerializer,
    CustomerRegisterSerializer,
    EmailOnlySerializer,
    LoginSerializer,
    ProfileUpdateSerializer,
    ResetPasswordSerializer,
    UserSummarySerializer,
    VerifyOTPSerializer,
)
from .services import (
    issue_user_otp,
    make_password_reset_token,
    verify_user_otp,
)


def _send_otp_response(user, purpose, success_status=status.HTTP_200_OK):
    ok, result, retry_after = issue_user_otp(user, purpose)
    if not ok:
        return api_error(
            message=result,
            errors={"retry_after_seconds": retry_after},
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        )
    return api_success(
        data=result,
        message="OTP generated (check server terminal).",
        status_code=success_status,
    )


def _build_auth_response(user, request, message, status_code=status.HTTP_200_OK):
    user.touch_last_active()
    refresh = RefreshToken.for_user(user)
    return api_success(
        data={
            "user": UserSummarySerializer(user, context={"request": request}).data,
            "tokens": {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            },
        },
        message=message,
        status_code=status_code,
    )


class CustomerRegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = CustomerRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return _send_otp_response(
            user, EmailOTP.Purpose.REGISTER, success_status=status.HTTP_201_CREATED
        )


class RegisterResendOTPView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = EmailOnlySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        user = User.objects.filter(
            email=email, status=User.AccountStatus.UNVERIFIED
        ).first()
        if not user:
            return api_error(
                message="No unverified registration found for this email.",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        return _send_otp_response(user, EmailOTP.Purpose.REGISTER)


class RegisterVerifyOTPView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = VerifyOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        otp = serializer.validated_data["otp"]

        user = User.objects.filter(
            email=email, status=User.AccountStatus.UNVERIFIED
        ).first()
        if not user:
            return api_error(
                message="No unverified registration found for this email.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        ok, result = verify_user_otp(user, EmailOTP.Purpose.REGISTER, otp)
        if not ok:
            return api_error(
                message=result,
                errors={"otp": [result]},
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        user.status = User.AccountStatus.ACTIVE
        user.save(update_fields=["status", "updated_at"])
        result.delete()
        return _build_auth_response(
            user,
            request,
            message="Email verified. Account activated successfully.",
        )


class CustomerLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(
            data=request.data,
            context={"request": request, "expected_user_type": User.UserType.CUSTOMER},
        )
        serializer.is_valid(raise_exception=True)
        return _build_auth_response(
            serializer.validated_data["user"],
            request,
            message="Logged in successfully.",
        )


class AdminLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(
            data=request.data,
            context={"request": request, "expected_user_type": User.UserType.ADMIN},
        )
        serializer.is_valid(raise_exception=True)
        return _build_auth_response(
            serializer.validated_data["user"],
            request,
            message="Admin authenticated successfully.",
        )


class ForgotPasswordSendOTPView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = EmailOnlySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        user = User.objects.filter(
            email=email, user_type=User.UserType.CUSTOMER
        ).first()
        if not user:
            return api_error(
                message="No customer account found with this email.",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        if user.status != User.AccountStatus.ACTIVE:
            return api_error(
                message="This account is not active. Contact support.",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        return _send_otp_response(user, EmailOTP.Purpose.FORGOT_PASSWORD)


class ForgotPasswordVerifyOTPView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = VerifyOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        otp = serializer.validated_data["otp"]

        user = User.objects.filter(
            email=email,
            user_type=User.UserType.CUSTOMER,
            status=User.AccountStatus.ACTIVE,
        ).first()
        if not user:
            return api_error(
                message="No active customer account found with this email.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        ok, result = verify_user_otp(user, EmailOTP.Purpose.FORGOT_PASSWORD, otp)
        if not ok:
            return api_error(
                message=result,
                errors={"otp": [result]},
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        return api_success(
            data={"email": email, "reset_token": make_password_reset_token(user)},
            message="OTP verified. You can now set a new password.",
        )


class ForgotPasswordResetView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        otp_record = serializer.validated_data["otp_record"]
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password", "updated_at"])
        otp_record.delete()
        return api_success(
            data=None,
            message="Password reset successfully. Please sign in with your new password.",
        )


class TokenRefreshAPIView(TokenRefreshView):
    permission_classes = [AllowAny]


class MeProfileView(APIView):
    def get(self, request):
        return api_success(
            data=UserSummarySerializer(request.user, context={"request": request}).data,
            message="Profile fetched successfully.",
        )

    def patch(self, request):
        serializer = ProfileUpdateSerializer(
            request.user,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return api_success(
            data=UserSummarySerializer(request.user, context={"request": request}).data,
            message="Profile updated successfully.",
        )


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password", "updated_at"])
        return api_success(data=None, message="Password updated successfully.")


class CustomerAddressViewSet(viewsets.ModelViewSet):
    permission_classes = [IsActiveCustomer]
    serializer_class = CustomerAddressSerializer

    def get_queryset(self):
        return CustomerAddress.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def update(self, request, *args, **kwargs):
        address = self.get_object()
        if address.orders.exists():
            return api_error(
                message="This address is linked to an existing order and cannot be modified.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        address = self.get_object()
        if address.orders.exists():
            return api_error(
                message="This address is linked to an existing order and cannot be deleted.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)


class AdminUserViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = AdminUserManageSerializer

    def get_queryset(self):
        qs = User.objects.filter(user_type=User.UserType.ADMIN)
        role = self.request.query_params.get("role")
        account_status = self.request.query_params.get("status")
        search = self.request.query_params.get("search", "").strip()
        if role and role != "all":
            qs = qs.filter(admin_role=role)
        if account_status and account_status != "all":
            qs = qs.filter(status=account_status)
        if search:
            qs = qs.filter(
                Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(email__icontains=search)
                | Q(phone__icontains=search)
            )
        return qs

    @action(detail=True, methods=["post"])
    def suspend(self, request, pk=None):
        target = self.get_object()
        if AdminUserManageSerializer._is_protected_super_admin(target):
            return api_error(
                message="The root or last active Super Admin account cannot be suspended.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        target.status = User.AccountStatus.SUSPENDED
        target.save(update_fields=["status", "updated_at"])
        return api_success(
            data=self.get_serializer(target).data,
            message=f"{target.full_name} has been suspended.",
        )

    @action(detail=True, methods=["post"])
    def reactivate(self, request, pk=None):
        target = self.get_object()
        target.status = User.AccountStatus.ACTIVE
        target.save(update_fields=["status", "updated_at"])
        return api_success(
            data=self.get_serializer(target).data,
            message=f"{target.full_name} reactivated.",
        )


class AdminCustomerViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsActiveAdminUser]

    def get_serializer_class(self):
        if self.action == "retrieve":
            return AdminCustomerDetailSerializer
        return UserSummarySerializer

    def get_queryset(self):
        qs = User.objects.filter(user_type=User.UserType.CUSTOMER).prefetch_related(
            "addresses"
        )
        account_status = self.request.query_params.get("status")
        search = self.request.query_params.get("search", "").strip()
        if account_status and account_status != "all":
            qs = qs.filter(status=account_status)
        if search:
            qs = qs.filter(
                Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(email__icontains=search)
                | Q(phone__icontains=search)
            )
        return qs
