from django.urls import path

from .views import CartDetailView, CartItemCreateView, CartItemDetailView, CartSyncView

urlpatterns = [
    path("cart/", CartDetailView.as_view(), name="cart-detail"),
    path("cart/sync/", CartSyncView.as_view(), name="cart-sync"),
    path("cart/items/", CartItemCreateView.as_view(), name="cart-item-add"),
    path("cart/items/<int:pk>/", CartItemDetailView.as_view(), name="cart-item-detail"),
]
