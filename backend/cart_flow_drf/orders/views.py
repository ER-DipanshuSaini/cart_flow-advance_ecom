from django.db import transaction
from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.views import APIView

from accounts.models import User
from accounts.permissions import (
    IsActiveAdminUser,
    IsActiveCustomer,
    require_admin_roles,
)
from config.responses import api_error, api_success

from .models import Order, OrderPayment, OrderTimelineEvent
from .serializers import (
    AdminOrderUpdateSerializer,
    CheckoutSerializer,
    OrderDetailSerializer,
    OrderListSerializer,
)
from .services import (
    build_fulfillment_mix,
    build_order_time_series,
    get_admin_orders_analytics,
    get_overview_kpis,
    get_recent_orders_queryset,
    get_top_selling_products,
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
                | Q(items__product_title__icontains=search)
            ).distinct()
        return qs

    @action(detail=False, methods=["get"])
    def analytics(self, request):
        period = str(request.query_params.get("period", "All")).strip()
        return api_success(data=get_admin_orders_analytics(period))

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
        base_qs = Order.objects.all()
        section = str(request.query_params.get("section", "")).strip()
        orders_period = str(request.query_params.get("orders_period", "All")).strip()
        revenue_period = str(request.query_params.get("revenue_period", "All")).strip()
        mix_period = str(request.query_params.get("mix_period", "All")).strip()

        section_handlers = {
            "orders_series": lambda: {
                "orders_series": build_order_time_series(
                    base_qs, orders_period, exclude_return_complete=True
                )
            },
            "revenue_series": lambda: {
                "revenue_series": build_order_time_series(
                    base_qs, revenue_period, exclude_return_complete=True
                )
            },
            "fulfillment_mix": lambda: {
                "fulfillment_mix": build_fulfillment_mix(base_qs, mix_period)
            },
        }
        if section in section_handlers:
            return api_success(data=section_handlers[section](), message="Analytics fetched.")

        top_products = get_top_selling_products(limit=4)
        for item in top_products:
            if item["image_url"]:
                item["image_url"] = request.build_absolute_uri(item["image_url"])

        recent_orders = OrderListSerializer(
            get_recent_orders_queryset(base_qs, limit=5),
            many=True,
            context={"request": request},
        ).data

        return api_success(
            data={
                "kpis": get_overview_kpis(base_qs),
                "orders_series": build_order_time_series(
                    base_qs, orders_period, exclude_return_complete=True
                ),
                "revenue_series": build_order_time_series(
                    base_qs, revenue_period, exclude_return_complete=True
                ),
                "fulfillment_mix": build_fulfillment_mix(base_qs, mix_period),
                "top_products": top_products,
                "recent_orders": recent_orders,
            },
            message="Analytics fetched.",
        )
