from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import AdminOrderViewSet, AdminOverviewStatsView, CustomerOrderViewSet

router = DefaultRouter()
router.register("orders", CustomerOrderViewSet, basename="customer-order")
router.register("admin/orders", AdminOrderViewSet, basename="admin-order")

urlpatterns = [
    path("admin/analytics/overview/", AdminOverviewStatsView.as_view(), name="admin-overview-stats"),
    path("", include(router.urls)),
]
