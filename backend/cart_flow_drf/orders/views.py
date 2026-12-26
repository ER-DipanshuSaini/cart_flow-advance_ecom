from datetime import timedelta

from django.db import transaction
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.views import APIView

from accounts.models import User
from accounts.permissions import IsActiveAdminUser, IsActiveCustomer, require_admin_roles
from config.responses import api_error, api_success

from .models import Order, OrderPayment, OrderTimelineEvent
from .serializers import (
    AdminOrderUpdateSerializer,
    CheckoutSerializer,
    OrderDetailSerializer,
    OrderListSerializer,
)

IsOrdersAdmin = require_admin_roles(User.AdminRole.ORDERS_LOGISTICS)


class CustomerOrderViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsActiveCustomer]
    serializer_class = OrderDetailSerializer

    def get_queryset(self):
        return (
            Order.objects.filter(user=self.request.user)
            .select_related("user", "address")
            .prefetch_related(
                "items__product__images",
                "items__variant__product_size",
                "timeline",
                "payments",
            )
        )

    @action(detail=False, methods=["post"])
    def checkout(self, request):
        serializer = CheckoutSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        return api_success(
            data=OrderDetailSerializer(order, context={"request": request}).data,
            message="Order placed successfully.",
            status_code=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def cancel(self, request, pk=None):
        order = self.get_object()
        if order.status in (Order.Status.DELIVERED, Order.Status.CANCELLED):
            return api_error(
                message=f"Cannot cancel an order that is already {order.status}.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        for item in order.items.select_related("variant"):
            if item.variant:
                item.variant.qty += item.quantity
                item.variant.save(update_fields=["qty", "updated_at"])

        order.status = Order.Status.CANCELLED
        if order.payment_status == Order.PaymentStatus.PAID:
            order.payment_status = Order.PaymentStatus.REFUNDED
            order.payments.filter(status=OrderPayment.Status.CAPTURED).update(
                status=OrderPayment.Status.REFUNDED
            )
        order.save(update_fields=["status", "payment_status", "updated_at"])

        reason = str(request.data.get("reason", "")).strip() or "Cancelled by customer."
        OrderTimelineEvent.objects.create(
            order=order,
            title="Order Cancelled",
            description=reason,
        )
        return api_success(
            data=OrderDetailSerializer(order).data,
            message="Order cancelled successfully.",
        )


class AdminOrderViewSet(viewsets.ModelViewSet):
    permission_classes = [IsOrdersAdmin]
    http_method_names = ["get", "patch"]

    def get_serializer_class(self):
        if self.action == "partial_update":
            return AdminOrderUpdateSerializer
        if self.action == "retrieve":
            return OrderDetailSerializer
        return OrderListSerializer

    def get_queryset(self):
        qs = Order.objects.select_related("user", "address").prefetch_related(
            "items__product__images",
            "items__variant__product_size",
            "timeline",
            "payments",
        )
        order_status = self.request.query_params.get("status")
        payment_status = self.request.query_params.get("payment_status")
        search = self.request.query_params.get("search", "").strip()

        if order_status and order_status != "all":
            qs = qs.filter(status=order_status)
        if payment_status and payment_status != "all":
            qs = qs.filter(payment_status=payment_status)
        if search:
            qs = qs.filter(
                Q(order_number__icontains=search)
                | Q(user__first_name__icontains=search)
                | Q(user__last_name__icontains=search)
                | Q(user__email__icontains=search)
            )
        return qs

    def partial_update(self, request, *args, **kwargs):
        order = self.get_object()
        serializer = self.get_serializer(order, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        return api_success(
            data=OrderDetailSerializer(updated, context={"request": request}).data,
            message="Order updated successfully.",
        )


class AdminOverviewStatsView(APIView):
    permission_classes = [IsActiveAdminUser]

    def get(self, request):
        days = int(request.query_params.get("days", 14))
        days = max(1, min(days, 90))
        since = timezone.now() - timedelta(days=days)

        non_cancelled = Order.objects.exclude(status=Order.Status.CANCELLED)
        total_revenue = non_cancelled.aggregate(val=Sum("total"))["val"] or 0
        total_orders = Order.objects.count()
        pending_orders = Order.objects.filter(
            status__in=[Order.Status.CONFIRMED, Order.Status.PACKAGE]
        ).count()
        total_customers = User.objects.filter(user_type=User.UserType.CUSTOMER).count()

        daily_series = (
            Order.objects.filter(created_at__gte=since)
            .annotate(date=TruncDate("created_at"))
            .values("date")
            .annotate(orders=Count("id"), revenue=Sum("total"))
            .order_by("date")
        )

        return api_success(
            data={
                "kpis": {
                    "total_revenue": f"{total_revenue:.2f}",
                    "total_orders": total_orders,
                    "pending_orders": pending_orders,
                    "total_customers": total_customers,
                },
                "chart": [
                    {
                        "date": row["date"].isoformat(),
                        "orders": row["orders"],
                        "revenue": f"{(row['revenue'] or 0):.2f}",
                    }
                    for row in daily_series
                ],
            },
            message="Analytics fetched.",
        )
