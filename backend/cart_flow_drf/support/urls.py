from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import AdminTicketViewSet, CustomerTicketViewSet

router = DefaultRouter()
router.register("tickets", CustomerTicketViewSet, basename="customer-ticket")
router.register("admin/tickets", AdminTicketViewSet, basename="admin-ticket")

urlpatterns = [
    path("", include(router.urls)),
]
