from html import escape
from html.parser import HTMLParser
import re

from django.db import transaction
from rest_framework import serializers

from .models import (
    Catalog,
    Product,
    ProductCareInstruction,
    ProductFAQ,
    ProductImage,
    ProductSize,
    ProductVariant,
    Supplier,
    WishlistItem,
)


class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = ["id", "name", "contact", "address", "created_at"]
        read_only_fields = ["id", "created_at"]


class CatalogSerializer(serializers.ModelSerializer):
    product_count = serializers.SerializerMethodField()

    def get_product_count(self, obj):
        if hasattr(obj, "active_product_count"):
            return obj.active_product_count
        return obj.products.count()

    class Meta:
        model = Catalog
        fields = [
            "id",
            "name",
            "description",
            "banner_image",
            "status",
            "product_count",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class ProductCareInstructionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductCareInstruction
        fields = ["id", "heading", "description"]


class ProductFAQSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductFAQ
        fields = ["id", "question", "answer"]


class ProductVariantSerializer(serializers.ModelSerializer):
    effective_price = serializers.DecimalField(
        max_digits=10, decimal_places=2, read_only=True
    )
    stock_status = serializers.ReadOnlyField()

    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "color",
            "qty",
            "effective_price",
            "stock_status",
        ]


class ProductSizeSerializer(serializers.ModelSerializer):
    colors = ProductVariantSerializer(many=True)

    class Meta:
        model = ProductSize
        fields = ["id", "size", "is_default", "colors"]


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ["id", "image", "alt_text", "is_primary"]


class ProductListSerializer(serializers.ModelSerializer):
    catalog_name = serializers.CharField(
        source="catalog.name", read_only=True, default=None
    )
    supplier_name = serializers.CharField(
        source="supplier.name", read_only=True, default=None
    )
    primary_image = serializers.SerializerMethodField()
    total_stock = serializers.SerializerMethodField()
    sizes = ProductSizeSerializer(many=True, read_only=True)

    class Meta:
        model = Product
        fields = [
            "id",
            "title",
            "catalog",
            "catalog_name",
            "supplier",
            "supplier_name",
            "selling_price",
            "mrp",
            "short_description",
            "status",
            "tags",
            "primary_image",
            "total_stock",
            "sizes",
            "created_at",
        ]

    def get_primary_image(self, obj):
        images = list(obj.images.all())
        img = next((i for i in images if i.is_primary), None) or (
            images[0] if images else None
        )
        if not img or not img.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(img.image.url) if request else img.image.url

    def get_total_stock(self, obj):
        return sum(v.qty for s in obj.sizes.all() for v in s.colors.all())


class ProductDetailSerializer(ProductListSerializer):
    images = ProductImageSerializer(many=True, read_only=True)
    care_instructions = ProductCareInstructionSerializer(many=True, read_only=True)
    faqs = ProductFAQSerializer(many=True, read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + [
            "description",
            "care_instructions",
            "faqs",
            "images",
            "updated_at",
        ]


class StorefrontVariantSerializer(serializers.ModelSerializer):
    stock_status = serializers.SerializerMethodField()

    class Meta:
        model = ProductVariant
        fields = ["id", "color", "stock_status"]

    def get_stock_status(self, obj):
        if obj.qty <= 0:
            return "Out of Stock"
        if obj.qty <= 5:
            return f"Only {obj.qty} left"
        if obj.qty <= 15:
            return "Limited Stock"
        return "In Stock"


class StorefrontSizeSerializer(serializers.ModelSerializer):
    colors = StorefrontVariantSerializer(many=True, read_only=True)

    class Meta:
        model = ProductSize
        fields = ["id", "size", "is_default", "colors"]


class StorefrontProductListSerializer(serializers.ModelSerializer):
    catalog_name = serializers.CharField(
        source="catalog.name", read_only=True, default=None
    )
    primary_image = serializers.SerializerMethodField()
    in_stock = serializers.SerializerMethodField()
    sizes = StorefrontSizeSerializer(many=True, read_only=True)

    class Meta:
        model = Product
        fields = [
            "id",
            "title",
            "catalog_name",
            "selling_price",
            "mrp",
            "short_description",
            "primary_image",
            "in_stock",
            "sizes",
        ]

    def get_primary_image(self, obj):
        images = list(obj.images.all())
        img = next((i for i in images if i.is_primary), None) or (
            images[0] if images else None
        )
        if not img or not img.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(img.image.url) if request else img.image.url

    def get_in_stock(self, obj):
        return any(v.qty > 0 for s in obj.sizes.all() for v in s.colors.all())


class StorefrontProductDetailSerializer(StorefrontProductListSerializer):
    images = ProductImageSerializer(many=True, read_only=True)
    care_instructions = ProductCareInstructionSerializer(many=True, read_only=True)
    faqs = ProductFAQSerializer(many=True, read_only=True)

    class Meta(StorefrontProductListSerializer.Meta):
        fields = StorefrontProductListSerializer.Meta.fields + [
            "description",
            "care_instructions",
            "faqs",
            "images",
        ]


class AdminCatalogDetailSerializer(CatalogSerializer):
    products = ProductListSerializer(many=True, read_only=True)

    class Meta(CatalogSerializer.Meta):
        fields = CatalogSerializer.Meta.fields + ["products"]


def _replace_nested_rows(model_cls, product, rows):
    existing = list(model_cls.objects.filter(product=product).order_by("id"))
    if len(existing) == len(rows) and all(
        all(getattr(obj, k) == v for k, v in row.items())
        for obj, row in zip(existing, rows)
    ):
        return
    model_cls.objects.filter(product=product).delete()
    model_cls.objects.bulk_create([model_cls(product=product, **row) for row in rows])


def _sync_product_sizes(product, sizes_data):
    existing_sizes = {
        ps.size: ps
        for ps in ProductSize.objects.filter(product=product).prefetch_related("colors")
    }
    has_explicit_default = any(bool(entry.get("is_default")) for entry in sizes_data)
    default_assigned = False
    kept_size_ids = set()

    for idx, size_entry in enumerate(sizes_data):
        size_name = size_entry["size"]
        colors_data = size_entry.get("colors", [])
        want_default = (
            bool(size_entry.get("is_default", False))
            if has_explicit_default
            else idx == 0
        )
        is_default = want_default and not default_assigned
        if is_default:
            default_assigned = True

        ps = existing_sizes.get(size_name)
        if ps is None:
            ps = ProductSize.objects.create(
                product=product, size=size_name, is_default=is_default
            )
        elif ps.is_default != is_default:
            ps.is_default = is_default
            ps.save(update_fields=["is_default"])

        kept_size_ids.add(ps.id)

        existing_variants = {v.color: v for v in ps.colors.all()}
        kept_colors = set()
        for c in colors_data:
            color_key = c["color"]
            qty_val = c.get("qty", 0)
            kept_colors.add(color_key)
            variant = existing_variants.get(color_key)
            if variant is None:
                ProductVariant.objects.create(
                    product_size=ps, color=color_key, qty=qty_val
                )
            elif variant.qty != qty_val:
                variant.qty = qty_val
                variant.save(update_fields=["qty", "updated_at"])

        removed_variant_ids = [
            v.id for col, v in existing_variants.items() if col not in kept_colors
        ]
        if removed_variant_ids:
            ProductVariant.objects.filter(id__in=removed_variant_ids).delete()

    removed_size_ids = [
        ps.id for ps in existing_sizes.values() if ps.id not in kept_size_ids
    ]
    if removed_size_ids:
        ProductSize.objects.filter(id__in=removed_size_ids).delete()


ALLOWED_RICH_TAGS = {
    "p",
    "br",
    "b",
    "strong",
    "i",
    "em",
    "u",
    "s",
    "strike",
    "ul",
    "ol",
    "li",
    "h1",
    "h2",
    "h3",
    "h4",
    "blockquote",
    "a",
    "div",
    "span",
}
STRIPPED_WITH_CONTENT_TAGS = {
    "script",
    "style",
    "iframe",
    "object",
    "embed",
    "svg",
    "noscript",
}


class _SafeHTMLSanitizer(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.parts = []
        self._skip_depth = 0

    def handle_starttag(self, tag, attrs):
        t = tag.lower()
        if t in STRIPPED_WITH_CONTENT_TAGS:
            self._skip_depth += 1
            return
        if self._skip_depth > 0 or t not in ALLOWED_RICH_TAGS:
            return
        if t == "a":
            safe_href = next(
                (
                    v
                    for k, v in attrs
                    if k.lower() == "href" and re.match(r"^https?://", v.strip(), re.I)
                ),
                None,
            )
            if safe_href:
                self.parts.append(
                    f'<a href="{escape(safe_href, quote=True)}" rel="noopener noreferrer">'
                )
                return
        self.parts.append(f"<{t}>")

    def handle_startendtag(self, tag, attrs):
        t = tag.lower()
        if self._skip_depth > 0 or t not in ALLOWED_RICH_TAGS:
            return
        if t == "br":
            self.parts.append("<br />")

    def handle_endtag(self, tag):
        t = tag.lower()
        if t in STRIPPED_WITH_CONTENT_TAGS:
            if self._skip_depth > 0:
                self._skip_depth -= 1
            return
        if self._skip_depth > 0 or t not in ALLOWED_RICH_TAGS or t == "br":
            return
        self.parts.append(f"</{t}>")

    def handle_data(self, data):
        if self._skip_depth == 0:
            self.parts.append(escape(data, quote=False))

    def handle_entityref(self, name):
        if self._skip_depth == 0:
            self.parts.append(f"&{name};")

    def handle_charref(self, name):
        if self._skip_depth == 0:
            self.parts.append(f"&#{name};")


def sanitize_rich_html(raw: str) -> str:
    if not raw:
        return ""
    parser = _SafeHTMLSanitizer()
    parser.feed(str(raw))
    parser.close()
    return "".join(parser.parts).strip()


class AdminProductWriteSerializer(serializers.ModelSerializer):
    sizes = ProductSizeSerializer(many=True, required=False)
    care_instructions = ProductCareInstructionSerializer(many=True, required=False)
    faqs = ProductFAQSerializer(many=True, required=False)
    keep_image_ids = serializers.ListField(
        child=serializers.IntegerField(), required=False, write_only=True
    )
    primary_image_id = serializers.IntegerField(
        required=False, allow_null=True, write_only=True
    )

    def validate_description(self, value):
        return sanitize_rich_html(value)

    class Meta:
        model = Product
        fields = [
            "id",
            "catalog",
            "supplier",
            "title",
            "selling_price",
            "mrp",
            "short_description",
            "description",
            "tags",
            "status",
            "sizes",
            "care_instructions",
            "faqs",
            "keep_image_ids",
            "primary_image_id",
        ]

    @transaction.atomic
    def create(self, validated_data):
        sizes_data = validated_data.pop("sizes", [])
        care_data = validated_data.pop("care_instructions", [])
        faqs_data = validated_data.pop("faqs", [])
        validated_data.pop("keep_image_ids", None)
        validated_data.pop("primary_image_id", None)
        product = Product.objects.create(**validated_data)
        _sync_product_sizes(product, sizes_data)
        _replace_nested_rows(ProductCareInstruction, product, care_data)
        _replace_nested_rows(ProductFAQ, product, faqs_data)
        return product

    @transaction.atomic
    def update(self, instance, validated_data):
        sizes_data = validated_data.pop("sizes", None)
        care_data = validated_data.pop("care_instructions", None)
        faqs_data = validated_data.pop("faqs", None)
        keep_image_ids = validated_data.pop("keep_image_ids", None)
        primary_image_id = validated_data.pop("primary_image_id", None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()

        if sizes_data is not None:
            _sync_product_sizes(instance, sizes_data)
        if care_data is not None:
            _replace_nested_rows(ProductCareInstruction, instance, care_data)
        if faqs_data is not None:
            _replace_nested_rows(ProductFAQ, instance, faqs_data)
        if keep_image_ids is not None:
            ProductImage.objects.filter(product=instance).exclude(
                id__in=keep_image_ids
            ).delete()
        if primary_image_id is not None:
            ProductImage.objects.filter(product=instance).update(is_primary=False)
            ProductImage.objects.filter(product=instance, id=primary_image_id).update(
                is_primary=True
            )
        return instance


class AdminInventoryVariantSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(
        source="product_size.product.id", read_only=True
    )
    product_title = serializers.CharField(
        source="product_size.product.title", read_only=True
    )
    catalog_name = serializers.CharField(
        source="product_size.product.catalog.name", read_only=True, default=None
    )
    size = serializers.CharField(source="product_size.size", read_only=True)
    effective_price = serializers.DecimalField(
        max_digits=10, decimal_places=2, read_only=True
    )
    stock_status = serializers.ReadOnlyField()

    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "product_id",
            "product_title",
            "catalog_name",
            "size",
            "color",
            "qty",
            "effective_price",
            "stock_status",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "size",
            "color",
            "updated_at",
        ]


class WishlistItemSerializer(serializers.ModelSerializer):
    product = ProductListSerializer(read_only=True)
    product_id = serializers.PrimaryKeyRelatedField(
        queryset=Product.objects.filter(status=Product.Status.ACTIVE),
        source="product",
        write_only=True,
    )

    class Meta:
        model = WishlistItem
        fields = ["id", "product", "product_id", "created_at"]
        read_only_fields = ["id", "created_at"]
