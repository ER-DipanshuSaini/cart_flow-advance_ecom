from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.views import APIView

from accounts.permissions import IsActiveCustomer
from config.responses import api_error, api_success

from .models import CartItem
from .serializers import (
    MAX_CART_ITEM_QTY,
    CartItemAddSerializer,
    CartItemSerializer,
    CartItemUpdateSerializer,
    CartSyncSerializer,
)


def _build_cart_payload(user, request):
    items = list(
        CartItem.objects.filter(user=user).select_related(
            "variant", "variant__product_size__product"
        ).prefetch_related("variant__product_size__product__images")
    )
    return {
        "items": CartItemSerializer(items, many=True, context={"request": request}).data,
        "item_count": sum(item.quantity for item in items),
        "subtotal": f"{sum(item.line_total for item in items):.2f}",
    }


class CartDetailView(APIView):
    permission_classes = [IsActiveCustomer]

    def get(self, request):
        return api_success(
            data=_build_cart_payload(request.user, request),
            message="Cart fetched.",
        )

    def delete(self, request):
        CartItem.objects.filter(user=request.user).delete()
        return api_success(
            data=_build_cart_payload(request.user, request),
            message="Cart cleared.",
        )


class CartSyncView(APIView):
    """Merges guest localStorage cart items into the authenticated user's cart."""

    permission_classes = [IsActiveCustomer]

    @transaction.atomic
    def post(self, request):
        serializer = CartSyncSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        for entry in serializer.validated_data["items"]:
            variant = entry["variant"]
            qty = entry["quantity"]
            cap = min(MAX_CART_ITEM_QTY, variant.qty)
            if cap <= 0:
                continue
            item, created = CartItem.objects.get_or_create(
                user=request.user,
                variant=variant,
                defaults={"quantity": min(qty, cap)},
            )
            if not created:
                item.quantity = min(item.quantity + qty, cap)
                item.save(update_fields=["quantity", "updated_at"])
        return api_success(
            data=_build_cart_payload(request.user, request),
            message="Cart synced.",
        )


class CartItemCreateView(APIView):
    permission_classes = [IsActiveCustomer]

    def post(self, request):
        serializer = CartItemAddSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        variant = serializer.validated_data["variant"]
        qty = serializer.validated_data["quantity"]

        item, created = CartItem.objects.get_or_create(
            user=request.user,
            variant=variant,
            defaults={"quantity": qty},
        )
        if not created:
            next_qty = item.quantity + qty
            if next_qty > variant.qty:
                return api_error(
                    message=f"Only {variant.qty} unit(s) available in stock.",
                    status_code=status.HTTP_400_BAD_REQUEST,
                )
            if next_qty > MAX_CART_ITEM_QTY:
                return api_error(
                    message=f"Maximum {MAX_CART_ITEM_QTY} unit(s) allowed per item.",
                    status_code=status.HTTP_400_BAD_REQUEST,
                )
            item.quantity = next_qty
            item.save(update_fields=["quantity", "updated_at"])

        return api_success(
            data=_build_cart_payload(request.user, request),
            message="Item added to cart.",
            status_code=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class CartItemDetailView(APIView):
    permission_classes = [IsActiveCustomer]

    def patch(self, request, pk):
        item = get_object_or_404(
            CartItem.objects.select_related("variant"), pk=pk, user=request.user
        )
        serializer = CartItemUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        qty = serializer.validated_data["quantity"]

        if qty > item.variant.qty:
            return api_error(
                message=f"Only {item.variant.qty} unit(s) available in stock.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        item.quantity = qty
        item.save(update_fields=["quantity", "updated_at"])
        return api_success(
            data=_build_cart_payload(request.user, request),
            message="Cart item updated.",
        )

    def delete(self, request, pk):
        item = get_object_or_404(CartItem, pk=pk, user=request.user)
        item.delete()
        return api_success(
            data=_build_cart_payload(request.user, request),
            message="Item removed from cart.",
        )
