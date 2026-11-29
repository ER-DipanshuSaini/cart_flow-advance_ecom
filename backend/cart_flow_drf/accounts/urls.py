from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AdminCustomerViewSet,
    AdminLoginView,
    AdminUserViewSet,
    ChangePasswordView,
    CustomerAddressViewSet,
    CustomerLoginView,
    CustomerRegisterView,
    MeProfileView,
    TokenRefreshAPIView,
)

router = DefaultRouter()
router.register("addresses", CustomerAddressViewSet, basename="customer-address")
router.register("admin/users", AdminUserViewSet, basename="admin-user")
router.register("admin/customers", AdminCustomerViewSet, basename="admin-customer")

urlpatterns = [
    path("auth/register/", CustomerRegisterView.as_view(), name="customer-register"),
    path("auth/login/", CustomerLoginView.as_view(), name="customer-login"),
    path("auth/admin/login/", AdminLoginView.as_view(), name="admin-login"),
    path("auth/refresh/", TokenRefreshAPIView.as_view(), name="token-refresh"),
    path("auth/me/", MeProfileView.as_view(), name="auth-me"),
    path("auth/change-password/", ChangePasswordView.as_view(), name="change-password"),
    path("", include(router.urls)),
]
