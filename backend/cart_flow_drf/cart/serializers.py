from rest_framework import serializers

from catalog.models import Product, ProductVariant
from config.store_config import MAX_CART_ITEM_QTY

from .models import CartItem


class CartItemSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(source="variant.product_size.product.id", read_only=True)
    product_title = serializers.CharField(source="variant.product_size.product.title", read_only=True)
    product_image = serializers.SerializerMethodField()
    size = serializers.CharField(source="variant.product_size.size", read_only=True)
    color = serializers.CharField(source="variant.color", read_only=True)
    stock_qty = serializers.IntegerField(source="variant.qty", read_only=True)
    unit_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    mrp = serializers.DecimalField(
        source="variant.product_size.product.mrp",
        max_digits=10,
        decimal_places=2,
        read_only=True,
        default=None,
    )
    line_total = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = CartItem
        fields = [
            "id",
            "variant_id",
            "product_id",
            "product_title",
            "product_image",
            "size",
            "color",
            "stock_qty",
            "quantity",
            "unit_price",
            "mrp",
            "line_total",
        ]

    def get_product_image(self, obj):
        img = obj.variant.product.images.first()
        if not img or not img.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(img.image.url) if request else img.image.url


class CartItemAddSerializer(serializers.Serializer):
    variant_id = serializers.PrimaryKeyRelatedField(
        queryset=ProductVariant.objects.select_related("product_size__product").filter(
            product_size__product__status=Product.Status.ACTIVE
        ),
        source="variant",
    )
    quantity = serializers.IntegerField(min_value=1, max_value=MAX_CART_ITEM_QTY, default=1)

    def validate(self, attrs):
        variant = attrs["variant"]
        qty = attrs["quantity"]
        if variant.qty < qty:
            raise serializers.ValidationError(
                {"quantity": [f"Only {variant.qty} unit(s) available in stock."]}
            )
        return attrs


class CartItemUpdateSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=MAX_CART_ITEM_QTY)


class CartSyncSerializer(serializers.Serializer):
    items = CartItemAddSerializer(many=True)
