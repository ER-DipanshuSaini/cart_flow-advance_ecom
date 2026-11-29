from django.contrib import admin

from .models import Order, OrderItem, OrderTimelineEvent


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0


class OrderTimelineInline(admin.TabularInline):
    model = OrderTimelineEvent
    extra = 0


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("order_number", "user", "total", "payment_method", "payment_status", "status", "created_at")
    list_filter = ("status", "payment_status", "payment_method")
    search_fields = ("order_number", "user__email")
    inlines = [OrderItemInline, OrderTimelineInline]
