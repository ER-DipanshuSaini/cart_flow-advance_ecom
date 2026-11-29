from django.contrib import admin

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


class ProductSizeInline(admin.TabularInline):
    model = ProductSize
    extra = 1


class ProductVariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 1


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1


class ProductCareInline(admin.TabularInline):
    model = ProductCareInstruction
    extra = 0


class ProductFAQInline(admin.TabularInline):
    model = ProductFAQ
    extra = 0


@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = ("name", "contact", "created_at")
    search_fields = ("name", "contact")


@admin.register(Catalog)
class CatalogAdmin(admin.ModelAdmin):
    list_display = ("name", "status", "created_at")
    list_filter = ("status",)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("title", "catalog", "supplier", "selling_price", "mrp", "status")
    list_filter = ("status", "catalog", "supplier")
    search_fields = ("title",)
    inlines = [ProductSizeInline, ProductImageInline, ProductCareInline, ProductFAQInline]


@admin.register(ProductSize)
class ProductSizeAdmin(admin.ModelAdmin):
    list_display = ("product", "size")
    inlines = [ProductVariantInline]


@admin.register(WishlistItem)
class WishlistItemAdmin(admin.ModelAdmin):
    list_display = ("user", "product", "created_at")
