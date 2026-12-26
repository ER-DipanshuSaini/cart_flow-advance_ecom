from decimal import Decimal, InvalidOperation

from django.db import transaction
from django.db.models import Avg, Count, Exists, OuterRef, Q, Value
from django.db.models.fields import BooleanField
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny

from accounts.permissions import IsActiveAdminUser, IsActiveCustomer
from config.responses import api_error, api_success
from config.store_config import (
    MAX_RELATED_PRODUCTS,
    MAX_REVIEW_COMMENT_LENGTH,
    MAX_REVIEW_IMAGES,
)
from orders.models import Order, OrderItem

from .models import (
    Catalog,
    Product,
    ProductReview,
    ProductReviewHelpful,
    ProductReviewImage,
    ProductVariant,
    Supplier,
    WishlistItem,
)
from .serializers import (
    AdminCatalogDetailSerializer,
    AdminInventoryVariantSerializer,
    AdminProductWriteSerializer,
    CatalogSerializer,
    ProductDetailSerializer,
    ProductImageSerializer,
    ProductListSerializer,
    ProductReviewSerializer,
    StorefrontProductDetailSerializer,
    StorefrontProductListSerializer,
    SupplierSerializer,
    WishlistItemSerializer,
    build_review_summary,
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


def _has_purchased_product(user, product):
    """Return True if the authenticated user has a non-cancelled order for this product."""
    if not user or not user.is_authenticated:
        return False
    return (
        OrderItem.objects.filter(order__user=user, product=product)
        .exclude(order__status=Order.Status.CANCELLED)
        .exists()
    )


class StorefrontProductViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]

    def get_serializer_class(self):
        if self.action == "retrieve":
            return StorefrontProductDetailSerializer
        return StorefrontProductListSerializer

    def get_queryset(self):
        user = getattr(self.request, "user", None)
        wishlisted_expr = (
            Exists(WishlistItem.objects.filter(user=user, product=OuterRef("pk")))
            if user and user.is_authenticated
            else Value(False, output_field=BooleanField())
        )
        qs = (
            Product.objects.filter(status=Product.Status.ACTIVE)
            .filter(Q(catalog__isnull=True) | Q(catalog__status=Catalog.Status.ACTIVE))
            .select_related("catalog", "supplier")
            .prefetch_related("sizes__colors", "images", "care_instructions", "faqs")
            .annotate(
                avg_rating=Avg("reviews__rating"),
                annotated_review_count=Count("reviews", distinct=True),
                annotated_is_wishlisted=wishlisted_expr,
            )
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
        related_products = [item[1] for item in scored[:MAX_RELATED_PRODUCTS]]
        serializer = StorefrontProductListSerializer(
            related_products, many=True, context=self.get_serializer_context()
        )
        return api_success(data=serializer.data)

    @action(detail=True, methods=["get", "post"], url_path="reviews")
    def reviews(self, request, pk=None):
        product = self.get_object()
        if request.method == "GET":
            reviews_qs = (
                ProductReview.objects.filter(product=product)
                .select_related("user")
                .prefetch_related("images", "helpful_votes")
                .annotate(annotated_helpful_count=Count("helpful_votes", distinct=True))
            )
            has_purchased = _has_purchased_product(request.user, product)
            has_reviewed = (
                request.user.is_authenticated
                and ProductReview.objects.filter(product=product, user=request.user).exists()
            )
            return api_success(
                data={
                    "reviews": ProductReviewSerializer(
                        reviews_qs, many=True, context=self.get_serializer_context()
                    ).data,
                    "summary": build_review_summary(reviews_qs),
                    "can_write_review": bool(has_purchased and not has_reviewed),
                    "has_purchased": has_purchased,
                    "has_reviewed": has_reviewed,
                }
            )

        if not IsActiveCustomer().has_permission(request, self):
            return api_error(
                "Please sign in with an active customer account to submit a review.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        if not _has_purchased_product(request.user, product):
            return api_error(
                "Only verified buyers who purchased this product can write a review.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        if ProductReview.objects.filter(product=product, user=request.user).exists():
            return api_error(
                "You have already submitted a review for this product.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        try:
            rating_val = Decimal(str(request.data.get("rating", "")))
        except (InvalidOperation, ValueError, TypeError):
            return api_error("Please provide a valid rating between 0.5 and 5.0.")

        if rating_val < Decimal("0.5") or rating_val > Decimal("5.0") or (rating_val * 2) % 1 != 0:
            return api_error("Rating must be between 0.5 and 5.0 in 0.5 increments.")

        comment = str(request.data.get("comment") or "").strip()[:MAX_REVIEW_COMMENT_LENGTH]
        uploaded_images = request.FILES.getlist("images")
        if len(uploaded_images) > MAX_REVIEW_IMAGES:
            return api_error(f"You can attach a maximum of {MAX_REVIEW_IMAGES} images.")

        with transaction.atomic():
            review = ProductReview.objects.create(
                product=product,
                user=request.user,
                rating=rating_val,
                comment=comment,
            )
            for img_file in uploaded_images:
                ProductReviewImage.objects.create(
                    review=review,
                    image=img_file,
                )

        reviews_qs = (
            ProductReview.objects.filter(product=product)
            .select_related("user")
            .prefetch_related("images", "helpful_votes")
            .annotate(annotated_helpful_count=Count("helpful_votes", distinct=True))
        )
        created_review = reviews_qs.get(pk=review.pk)
        return api_success(
            data={
                "review": ProductReviewSerializer(
                    created_review, context=self.get_serializer_context()
                ).data,
                "summary": build_review_summary(reviews_qs),
                "can_write_review": False,
                "has_purchased": True,
                "has_reviewed": True,
            },
            message="Review submitted successfully.",
            status_code=status.HTTP_201_CREATED,
        )


class StorefrontReviewViewSet(viewsets.GenericViewSet):
    permission_classes = [IsActiveCustomer]
    queryset = ProductReview.objects.all()

    @action(detail=True, methods=["post"])
    def helpful(self, request, pk=None):
        review = self.get_object()
        ProductReviewHelpful.objects.get_or_create(review=review, user=request.user)
        return api_success(
            data={
                "id": review.id,
                "helpful_count": review.helpful_votes.count(),
                "helpful_by_me": True,
            },
            message="Marked as helpful.",
        )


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
