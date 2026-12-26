from django.db.models import Count, Q, Sum
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenRefreshView

from config.responses import api_error, api_success

from .models import CustomerAddress, User
from .permissions import IsActiveAdminUser, IsActiveCustomer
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
    ServiceError,
    is_protected_super_admin,
    issue_jwt_tokens,
    register_unverified_customer,
    resend_register_otp,
    reset_customer_password,
    send_forgot_password_otp,
    verify_forgot_password_otp,
    verify_register_otp,
)


def _auth_success(user, request, message, status_code=status.HTTP_200_OK):
    tokens = issue_jwt_tokens(user)
    return api_success(
        data={
            "user": UserSummarySerializer(user, context={"request": request}).data,
            "tokens": tokens,
        },
        message=message,
        status_code=status_code,
    )


def _handle_service_error(exc):
    return api_error(
        message=exc.message,
        errors=exc.errors,
        status_code=exc.status_code,
    )


class CustomerRegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = CustomerRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            data = register_unverified_customer(serializer.validated_data)
        except ServiceError as exc:
            return _handle_service_error(exc)
        return api_success(
            data=data,
            message="OTP generated (check email).",
            status_code=status.HTTP_201_CREATED,
        )


class RegisterResendOTPView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = EmailOnlySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            data = resend_register_otp(serializer.validated_data["email"])
        except ServiceError as exc:
            return _handle_service_error(exc)
        return api_success(data=data, message="OTP generated (check email).")


class RegisterVerifyOTPView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = VerifyOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user = verify_register_otp(
                serializer.validated_data["email"],
                serializer.validated_data["otp"],
            )
        except ServiceError as exc:
            return _handle_service_error(exc)
        return _auth_success(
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
        return _auth_success(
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
        return _auth_success(
            serializer.validated_data["user"],
            request,
            message="Admin authenticated successfully.",
        )


class ForgotPasswordSendOTPView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = EmailOnlySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            data = send_forgot_password_otp(serializer.validated_data["email"])
        except ServiceError as exc:
            return _handle_service_error(exc)
        return api_success(data=data, message="OTP generated (check email).")


class ForgotPasswordVerifyOTPView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = VerifyOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        try:
            reset_token = verify_forgot_password_otp(
                email, serializer.validated_data["otp"]
            )
        except ServiceError as exc:
            return _handle_service_error(exc)
        return api_success(
            data={"email": email, "reset_token": reset_token},
            message="OTP verified. You can now set a new password.",
        )


class ForgotPasswordResetView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            reset_customer_password(
                serializer.validated_data["reset_token"],
                serializer.validated_data["new_password"],
            )
        except ServiceError as exc:
            return _handle_service_error(exc)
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


class CustomerDashboardCountsView(APIView):
    permission_classes = [IsActiveCustomer]

    def get(self, request):
        from catalog.models import WishlistItem
        from orders.models import Order
        from support.models import SupportTicket

        orders_agg = Order.objects.filter(user=request.user).aggregate(
            count=Count("id"),
            total_spent=Sum("total", filter=~Q(status=Order.Status.CANCELLED)),
        )
        wishlist_count = WishlistItem.objects.filter(user=request.user).count()
        addresses_count = CustomerAddress.objects.filter(user=request.user).count()
        tickets_count = SupportTicket.objects.filter(user=request.user).count()

        return api_success(
            data={
                "orders_count": int(orders_agg["count"] or 0),
                "total_spent": f"{orders_agg['total_spent'] or 0:.2f}",
                "wishlist_count": wishlist_count,
                "addresses_count": addresses_count,
                "tickets_count": tickets_count,
            },
            message="Dashboard counts fetched.",
        )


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
    permission_classes = [IsActiveAdminUser]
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
        if is_protected_super_admin(target):
            return api_error(
                message="The last active Super Admin account cannot be suspended.",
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
