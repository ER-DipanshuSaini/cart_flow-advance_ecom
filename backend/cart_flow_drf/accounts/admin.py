from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import CustomerAddress, EmailOTP, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ("-created_at",)
    list_display = ("email", "first_name", "last_name", "user_type", "admin_role", "status")
    list_filter = ("user_type", "admin_role", "status")
    search_fields = ("email", "first_name", "last_name", "phone")

    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Personal Info", {"fields": ("first_name", "last_name", "phone", "profile_pic")}),
        ("Role & Access", {"fields": ("user_type", "admin_role", "status")}),
        ("Permissions", {"fields": ("is_superuser", "groups", "user_permissions")}),
        ("Timestamps", {"fields": ("last_login", "last_active")}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "first_name", "last_name", "user_type", "admin_role", "password1", "password2"),
            },
        ),
    )


@admin.register(CustomerAddress)
class CustomerAddressAdmin(admin.ModelAdmin):
    list_display = ("user", "label", "full_name", "city", "pincode", "is_default")
    list_filter = ("label", "state")
    search_fields = ("user__email", "full_name", "city", "pincode")


@admin.register(EmailOTP)
class EmailOTPAdmin(admin.ModelAdmin):
    list_display = ("user", "purpose", "code", "send_count", "is_verified", "is_used", "expires_at", "created_at")
    list_filter = ("purpose", "is_verified", "is_used")
    search_fields = ("user__email",)
