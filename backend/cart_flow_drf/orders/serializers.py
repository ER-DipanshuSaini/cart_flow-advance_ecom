from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from accounts.models import CustomerAddress
from accounts.serializers import CustomerAddressSerializer
from cart.models import CartItem
from catalog.models import ProductVariant
from config.store_config import SHIPPING_FEE

from .models import Order, OrderItem, OrderTimelineEvent


class OrderItemSerializer(serializers.ModelSerializer):
    product_image = serializers.SerializerMethodField()
    size = serializers.CharField(source="variant.product_size.size", read_only=True, default="")
    color = serializers.CharField(source="variant.color", read_only=True, default="")
    line_total = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product_id",
            "variant_id",
            "product_title",
            "product_image",
            "size",
            "color",
            "unit_price",
            "quantity",
            "line_total",
        ]

    def get_product_image(self, obj):
        if not obj.product:
            return None
        img = obj.product.images.first()
        if not img or not img.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(img.image.url) if request else img.image.url


class OrderTimelineEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderTimelineEvent
        fields = ["id", "title", "description", "created_at"]


class OrderListSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="user.full_name", read_only=True)
    customer_email = serializers.EmailField(source="user.email", read_only=True)
    shipping_city = serializers.CharField(source="address.city", read_only=True)
    shipping_state = serializers.CharField(source="address.state", read_only=True)
    item_count = serializers.SerializerMethodField()
    items_summary = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer_name",
            "customer_email",
            "shipping_city",
            "shipping_state",
            "payment_method",
            "payment_status",
            "status",
            "subtotal",
            "shipping_fee",
            "tax",
            "total",
            "item_count",
            "items_summary",
            "created_at",
        ]

    def get_item_count(self, obj):
        return sum(item.quantity for item in obj.items.all())

    def get_items_summary(self, obj):
        titles = [f"{item.product_title} x{item.quantity}" for item in obj.items.all()]
        return ", ".join(titles)


class OrderDetailSerializer(OrderListSerializer):
    address = CustomerAddressSerializer(read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)
    timeline = OrderTimelineEventSerializer(many=True, read_only=True)

    class Meta(OrderListSerializer.Meta):
        fields = OrderListSerializer.Meta.fields + [
            "address",
            "items",
            "timeline",
            "updated_at",
        ]


class CheckoutSerializer(serializers.Serializer):
    address_id = serializers.IntegerField()
    payment_method = serializers.ChoiceField(
        choices=Order.PaymentMethod.choices,
        default=Order.PaymentMethod.ONLINE,
    )

    def validate_address_id(self, value):
        user = self.context["request"].user
        address = CustomerAddress.objects.filter(pk=value, user=user).first()
        if not address:
            raise serializers.ValidationError("Selected address not found.")
        return address

    @transaction.atomic
    def create(self, validated_data):
        user = self.context["request"].user
        address = validated_data["address_id"]
        cart_qs = CartItem.objects.filter(user=user)
        if not cart_qs.exists():
            raise serializers.ValidationError("Your cart is empty.")

        cart_items = list(
            cart_qs.select_related("variant", "variant__product_size__product")
        )
        variant_ids = [ci.variant_id for ci in cart_items]
        locked_variants = {
            v.id: v
            for v in ProductVariant.objects.select_for_update().filter(id__in=variant_ids)
        }

        subtotal = Decimal("0.00")
        order_items_to_create = []
        for ci in cart_items:
            variant = locked_variants[ci.variant_id]
            if variant.qty < ci.quantity:
                raise serializers.ValidationError(
                    f"Insufficient stock for {variant.product.title} ({variant.size})."
                )
            unit_price = variant.effective_price
            subtotal += unit_price * ci.quantity

            order_items_to_create.append(
                OrderItem(
                    product=variant.product,
                    variant=variant,
                    product_title=variant.product.title,
                    unit_price=unit_price,
                    quantity=ci.quantity,
                )
            )
            variant.qty -= ci.quantity
            variant.save(update_fields=["qty", "updated_at"])

        shipping_fee = Decimal(str(SHIPPING_FEE))
        tax = Decimal("0.00")
        total = subtotal + shipping_fee

        payment_method = validated_data["payment_method"]
        payment_status = (
            Order.PaymentStatus.PAID
            if payment_method == Order.PaymentMethod.ONLINE
            else Order.PaymentStatus.PENDING
        )

        order = Order.objects.create(
            user=user,
            address=address,
            payment_method=payment_method,
            payment_status=payment_status,
            status=Order.Status.CONFIRMED,
            subtotal=subtotal,
            shipping_fee=shipping_fee,
            tax=tax,
            total=total,
        )

        for oi in order_items_to_create:
            oi.order = order
        OrderItem.objects.bulk_create(order_items_to_create)

        OrderTimelineEvent.objects.create(
            order=order,
            title="Order Confirmed",
            description=f"Order created via {payment_method} checkout.",
        )

        cart_qs.delete()
        return order


class AdminOrderUpdateSerializer(serializers.ModelSerializer):
    note = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = Order
        fields = ["status", "payment_status", "note"]

    @transaction.atomic
    def update(self, instance, validated_data):
        note = validated_data.pop("note", "").strip()
        prev_status = instance.status
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()

        if instance.status != prev_status or note:
            OrderTimelineEvent.objects.create(
                order=instance,
                title=instance.get_status_display(),
                description=note or f"Status updated from {prev_status} to {instance.status}.",
            )
        return instance
