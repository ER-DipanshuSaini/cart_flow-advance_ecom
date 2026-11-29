from rest_framework.permissions import BasePermission

from .models import User


class IsActiveCustomer(BasePermission):
    """Allows access only to active customer accounts."""

    message = "Customer account required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.user_type == User.UserType.CUSTOMER
            and user.status == User.AccountStatus.ACTIVE
        )


class IsActiveAdminUser(BasePermission):
    """Allows access only to active admin staff accounts."""

    message = "Admin access required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.user_type == User.UserType.ADMIN
            and user.status == User.AccountStatus.ACTIVE
        )


class IsSuperAdmin(IsActiveAdminUser):
    """Allows access only to active Super Admin accounts."""

    message = "Super Admin privileges required."

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        return request.user.admin_role == User.AdminRole.SUPER_ADMIN


def require_admin_roles(*allowed_roles):
    """Factory returning a permission class for specific admin roles (Super Admin always allowed)."""

    class RolePermission(IsActiveAdminUser):
        message = "You do not have permission for this admin operation."

        def has_permission(self, request, view):
            if not super().has_permission(request, view):
                return False
            if request.user.admin_role == User.AdminRole.SUPER_ADMIN:
                return True
            return request.user.admin_role in allowed_roles

    RolePermission.__name__ = f"RequireAdminRoles_{'_'.join(r.replace(' ', '') for r in allowed_roles)}"
    return RolePermission
