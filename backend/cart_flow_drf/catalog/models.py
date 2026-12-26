from django.conf import settings
from django.db import models


class Supplier(models.Model):
    """Product vendor / mill / warehouse supplier."""

    name = models.CharField(max_length=120, unique=True)
    contact = models.CharField(max_length=32, blank=True)
    address = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Catalog(models.Model):
    """Storefront collection / category."""

    class Status(models.TextChoices):
        ACTIVE = "Active", "Active"
        DRAFT = "Draft", "Draft"
        ARCHIVED = "Archived", "Archived"

    name = models.CharField(max_length=120)
    description = models.TextField(blank=True, default="")
    banner_image = models.ImageField(upload_to="catalogs/", blank=True, null=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.ACTIVE, db_index=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.name


class Product(models.Model):
    """Storefront product master record aligned with AdminProductFormPage."""

    class Status(models.TextChoices):
        ACTIVE = "Active", "Active"
        DRAFT = "Draft", "Draft"
        PRIVATE = "Private", "Private"
        ARCHIVED = "Archived", "Archived"

    catalog = models.ForeignKey(
        Catalog,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="products",
    )
    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="products",
    )
    title = models.CharField(max_length=200)
    selling_price = models.DecimalField(max_digits=10, decimal_places=2)
    mrp = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True)
    short_description = models.CharField(max_length=300, blank=True)
    description = models.TextField(blank=True)
    tags = models.JSONField(default=list, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT, db_index=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class ProductCareInstruction(models.Model):
    """Multiple care instruction points per product."""

    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, related_name="care_instructions"
    )
    heading = models.CharField(max_length=80)
    description = models.CharField(max_length=255)

    def __str__(self):
        return f"{self.product.title} - {self.heading}"


class ProductFAQ(models.Model):
    """Multiple FAQ items per product."""

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="faqs")
    question = models.CharField(max_length=200)
    answer = models.TextField()

    def __str__(self):
        return f"{self.product.title} - {self.question[:40]}"


class ProductSize(models.Model):
    """Size option belonging to a product (e.g. S, M, L, 40R)."""

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="sizes")
    size = models.CharField(max_length=32)
    is_default = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["product", "size"],
                name="unique_product_size",
            )
        ]

    def __str__(self):
        return f"{self.product.title} - {self.size}"


class ProductVariant(models.Model):
    """Color + stock quantity inside a specific product size."""

    product_size = models.ForeignKey(
        ProductSize, on_delete=models.CASCADE, related_name="colors"
    )
    color = models.CharField(max_length=16)
    qty = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["product_size", "color"],
                name="unique_size_color",
            )
        ]

    def __str__(self):
        return f"{self.product_size} ({self.color})"

    @property
    def product(self):
        return self.product_size.product

    @property
    def size(self):
        return self.product_size.size

    @property
    def effective_price(self):
        return self.product_size.product.selling_price

    @property
    def stock_status(self):
        if self.qty == 0:
            return "Out of Stock"
        if self.qty <= 5:
            return "Low Stock"
        return "In Stock"


class ProductImage(models.Model):
    """Gallery images for a product."""

    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, related_name="images"
    )
    image = models.ImageField(upload_to="products/")
    alt_text = models.CharField(max_length=160, blank=True)
    is_primary = models.BooleanField(default=False)

    class Meta:
        ordering = ["-is_primary", "id"]

    def __str__(self):
        return f"Image for {self.product.title}"


class WishlistItem(models.Model):
    """Customer saved wishlist products."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="wishlist_items",
    )
    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, related_name="wishlisted_by"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "product"], name="unique_user_wishlist_product"
            )
        ]

    def __str__(self):
        return f"{self.user.email} -> {self.product.title}"


class ProductReview(models.Model):
    """Customer rating & review for a product."""

    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, related_name="reviews"
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="product_reviews",
    )
    rating = models.DecimalField(max_digits=2, decimal_places=1)
    comment = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        unique_together = ("product", "user")

    def __str__(self):
        return f"{self.product.title} - {self.user.email} ({self.rating})"


class ProductReviewImage(models.Model):
    """Images attached to a customer review (max 4)."""

    review = models.ForeignKey(
        ProductReview, on_delete=models.CASCADE, related_name="images"
    )
    image = models.ImageField(upload_to="reviews/")

    def __str__(self):
        return f"ReviewImage #{self.pk} for Review #{self.review_id}"


class ProductReviewHelpful(models.Model):
    """Tracks helpful votes on a product review."""

    review = models.ForeignKey(
        ProductReview, on_delete=models.CASCADE, related_name="helpful_votes"
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="review_helpful_votes",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("review", "user")

    def __str__(self):
        return f"{self.user.email} helpful on Review #{self.review_id}"
