from django.db.models import Count, Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny

from accounts.permissions import IsActiveAdminUser, IsActiveCustomer
from config.responses import api_success

from .models import Catalog, Product, ProductVariant, Supplier, WishlistItem
from .serializers import (
    AdminCatalogDetailSerializer,
    AdminInventoryVariantSerializer,
    AdminProductWriteSerializer,
    CatalogSerializer,
    ProductDetailSerializer,
    ProductImageSerializer,
    ProductListSerializer,
    StorefrontProductDetailSerializer,
    StorefrontProductListSerializer,
    SupplierSerializer,
    WishlistItemSerializer,
)

IsCatalogAdmin = IsActiveAdminUser


class StorefrontCatalogViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = CatalogSerializer

    def get_queryset(self):
        return Catalog.objects.filter(status=Catalog.Status.ACTIVE).annotate(
            active_product_count=Count(
                "products",
                filter=Q(products__status=Product.Status.ACTIVE),
            )
        )


def _parse_tags(raw_tags):
    """Normalize Product.tags (list or comma-separated string) into a lowercase set."""
    if isinstance(raw_tags, list):
        return {str(tag).strip().lower() for tag in raw_tags if str(tag).strip()}
    if isinstance(raw_tags, str):
        return {tag.strip().lower() for tag in raw_tags.split(",") if tag.strip()}
    return set()


class StorefrontProductViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]

    def get_serializer_class(self):
        if self.action == "retrieve":
            return StorefrontProductDetailSerializer
        return StorefrontProductListSerializer

    def get_queryset(self):
        qs = (
            Product.objects.filter(status=Product.Status.ACTIVE)
            .filter(Q(catalog__isnull=True) | Q(catalog__status=Catalog.Status.ACTIVE))
            .select_related("catalog", "supplier")
            .prefetch_related("sizes__colors", "images", "care_instructions", "faqs")
        )
        catalog_id = self.request.query_params.get("catalog")
        search = self.request.query_params.get("search", "").strip()

        if catalog_id and catalog_id != "all":
            qs = qs.filter(catalog_id=catalog_id)
        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(short_description__icontains=search)
                | Q(description__icontains=search)
            )
        return qs

    @action(detail=True, methods=["get"])
    def related(self, request, pk=None):
        product = self.get_object()
        product_tags = _parse_tags(product.tags)
        if not product_tags:
            return api_success(data=[])

        candidates = (
            self.get_queryset()
            .exclude(id=product.id)
            .order_by("-created_at")
        )
        scored = []
        for candidate in candidates:
            overlap = len(product_tags & _parse_tags(candidate.tags))
            if overlap > 0:
                scored.append((overlap, candidate))

        scored.sort(key=lambda item: (-item[0], -item[1].created_at.timestamp()))
        related_products = [item[1] for item in scored[:4]]
        serializer = StorefrontProductListSerializer(
            related_products, many=True, context=self.get_serializer_context()
        )
        return api_success(data=serializer.data)


class WishlistViewSet(viewsets.ModelViewSet):
    permission_classes = [IsActiveCustomer]
    serializer_class = WishlistItemSerializer
    http_method_names = ["get", "post", "delete"]

    def get_queryset(self):
        return (
            WishlistItem.objects.filter(user=self.request.user)
            .select_related("product", "product__catalog", "product__supplier")
            .prefetch_related("product__images", "product__sizes__colors")
        )

    def perform_create(self, serializer):
        product = serializer.validated_data["product"]
        item, _ = WishlistItem.objects.get_or_create(user=self.request.user, product=product)
        serializer.instance = item

    @action(detail=False, methods=["post"])
    def toggle(self, request):
        product_id = request.data.get("product_id")
        existing = WishlistItem.objects.filter(user=request.user, product_id=product_id).first()
        if existing:
            existing.delete()
            return api_success(data={"wishlisted": False}, message="Removed from wishlist.")
        serializer = self.get_serializer(data={"product_id": product_id})
        serializer.is_valid(raise_exception=True)
        WishlistItem.objects.create(user=request.user, product=serializer.validated_data["product"])
        return api_success(
            data={"wishlisted": True},
            message="Added to wishlist.",
            status_code=status.HTTP_201_CREATED,
        )


class AdminSupplierViewSet(viewsets.ModelViewSet):
    permission_classes = [IsCatalogAdmin]
    serializer_class = SupplierSerializer
    queryset = Supplier.objects.all()

    @action(detail=False, methods=["get"], pagination_class=None)
    def options(self, request):
        rows = list(Supplier.objects.order_by("name").values("id", "name"))
        return api_success(data=rows)


class AdminCatalogViewSet(viewsets.ModelViewSet):
    permission_classes = [IsCatalogAdmin]
    queryset = Catalog.objects.prefetch_related(
        "products__catalog",
        "products__supplier",
        "products__images",
        "products__sizes__colors",
    ).all()

    def get_serializer_class(self):
        if self.action == "retrieve":
            return AdminCatalogDetailSerializer
        return CatalogSerializer

    @action(detail=False, methods=["get"], pagination_class=None)
    def options(self, request):
        rows = list(Catalog.objects.order_by("name").values("id", "name"))
        return api_success(data=rows)


class AdminProductViewSet(viewsets.ModelViewSet):
    permission_classes = [IsCatalogAdmin]

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return AdminProductWriteSerializer
        if self.action == "retrieve":
            return ProductDetailSerializer
        return ProductListSerializer

    def get_queryset(self):
        qs = Product.objects.select_related("catalog", "supplier").prefetch_related(
            "sizes__colors", "images", "care_instructions", "faqs"
        )
        status_param = self.request.query_params.get("status")
        catalog_id = self.request.query_params.get("catalog")
        search = self.request.query_params.get("search", "").strip()
        if status_param and status_param != "all":
            qs = qs.filter(status=status_param)
        if catalog_id and catalog_id != "all":
            qs = qs.filter(catalog_id=catalog_id)
        if search:
            qs = qs.filter(title__icontains=search)
        return qs

    @action(detail=True, methods=["post"])
    def upload_image(self, request, pk=None):
        product = self.get_object()
        serializer = ProductImageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(product=product)
        return api_success(
            data=serializer.data,
            message="Product image added.",
            status_code=status.HTTP_201_CREATED,
        )


class AdminInventoryViewSet(viewsets.ModelViewSet):
    permission_classes = [IsCatalogAdmin]
    serializer_class = AdminInventoryVariantSerializer
    http_method_names = ["get", "patch"]

    def get_queryset(self):
        qs = ProductVariant.objects.select_related(
            "product_size__product", "product_size__product__catalog"
        )
        stock_filter = self.request.query_params.get("stock_status")
        search = self.request.query_params.get("search", "").strip()
        if stock_filter == "out":
            qs = qs.filter(qty=0)
        elif stock_filter == "low":
            qs = qs.filter(qty__gt=0, qty__lte=5)
        if search:
            qs = qs.filter(
                Q(product_size__product__title__icontains=search)
                | Q(product_size__size__icontains=search)
                | Q(color__icontains=search)
            )
        return qs
