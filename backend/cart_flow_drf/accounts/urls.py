from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AdminCustomerViewSet,
    AdminLoginView,
    AdminSidebarCountsView,
    AdminUserViewSet,
    ChangePasswordView,
    CustomerAddressViewSet,
    CustomerDashboardCountsView,
    CustomerLoginView,
    CustomerRegisterView,
    ForgotPasswordResetView,
    ForgotPasswordSendOTPView,
    ForgotPasswordVerifyOTPView,
    MeProfileView,
    RegisterResendOTPView,
    RegisterVerifyOTPView,
    TokenRefreshAPIView,
)

router = DefaultRouter()
router.register("addresses", CustomerAddressViewSet, basename="customer-address")
router.register("admin/users", AdminUserViewSet, basename="admin-user")
router.register("admin/customers", AdminCustomerViewSet, basename="admin-customer")

urlpatterns = [
    path("auth/register/", CustomerRegisterView.as_view(), name="customer-register"),
    path("auth/register/resend-otp/", RegisterResendOTPView.as_view(), name="register-resend-otp"),
    path("auth/register/verify-otp/", RegisterVerifyOTPView.as_view(), name="register-verify-otp"),
    path("auth/login/", CustomerLoginView.as_view(), name="customer-login"),
    path("auth/admin/login/", AdminLoginView.as_view(), name="admin-login"),
    path("auth/forgot-password/send-otp/", ForgotPasswordSendOTPView.as_view(), name="forgot-send-otp"),
    path("auth/forgot-password/verify-otp/", ForgotPasswordVerifyOTPView.as_view(), name="forgot-verify-otp"),
    path("auth/forgot-password/reset/", ForgotPasswordResetView.as_view(), name="forgot-reset"),
    path("auth/refresh/", TokenRefreshAPIView.as_view(), name="token-refresh"),
    path("auth/me/", MeProfileView.as_view(), name="auth-me"),
    path("auth/change-password/", ChangePasswordView.as_view(), name="change-password"),
    path("dashboard/counts/", CustomerDashboardCountsView.as_view(), name="customer-dashboard-counts"),
    path("admin/sidebar/counts/", AdminSidebarCountsView.as_view(), name="admin-sidebar-counts"),
    path("", include(router.urls)),
]
