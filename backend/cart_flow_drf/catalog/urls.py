from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AdminCatalogViewSet,
    AdminInventoryViewSet,
    AdminProductViewSet,
    AdminSupplierViewSet,
    StorefrontCatalogViewSet,
    StorefrontProductViewSet,
    StorefrontReviewViewSet,
    WishlistViewSet,
)

router = DefaultRouter()
router.register("store/catalogs", StorefrontCatalogViewSet, basename="store-catalog")
router.register("store/products", StorefrontProductViewSet, basename="store-product")
router.register("store/reviews", StorefrontReviewViewSet, basename="store-review")
router.register("wishlist", WishlistViewSet, basename="wishlist")
router.register("admin/suppliers", AdminSupplierViewSet, basename="admin-supplier")
router.register("admin/catalogs", AdminCatalogViewSet, basename="admin-catalog")
router.register("admin/products", AdminProductViewSet, basename="admin-product")
router.register("admin/inventory", AdminInventoryViewSet, basename="admin-inventory")

urlpatterns = [
    path("", include(router.urls)),
]
