from django.contrib.auth.models import BaseUserManager


class UserManager(BaseUserManager):
    """Custom manager using email as the unique authentication identifier."""

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Email address is required.")
        email = self.normalize_email(email).lower()
        extra_fields.setdefault("user_type", self.model.UserType.CUSTOMER)
        extra_fields.setdefault("status", self.model.AccountStatus.ACTIVE)
        extra_fields.setdefault("is_superuser", False)

        user = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_admin_user(self, email, password=None, **extra_fields):
        if not password:
            raise ValueError("Admin accounts require a password.")
        extra_fields["user_type"] = self.model.UserType.ADMIN
        extra_fields["is_superuser"] = False
        extra_fields.setdefault("admin_role", self.model.AdminRole.CATALOG_MANAGER)
        extra_fields.setdefault("status", self.model.AccountStatus.ACTIVE)
        return self.create_user(email, password, **extra_fields)

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields["user_type"] = self.model.UserType.SUPER_ADMIN
        extra_fields.setdefault("admin_role", self.model.AdminRole.SUPER_ADMIN)
        extra_fields.setdefault("status", self.model.AccountStatus.ACTIVE)
        extra_fields.setdefault("is_superuser", True)

        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")
        return self.create_user(email, password, **extra_fields)
