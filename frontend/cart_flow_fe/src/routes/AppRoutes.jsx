import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { OverlayLoader } from '../components/ui';
import StorefrontLayout from '../layouts/StorefrontLayout';
import HomePage from '../pages/store/HomePage';
import ShopPage from '../pages/store/ShopPage';
import CatalogPage from '../pages/store/CatalogPage';
import ProductDetailPage from '../pages/store/ProductDetailPage';
import CartPage from '../pages/store/CartPage';
import CheckoutPage from '../pages/store/CheckoutPage';
import OrderConfirmationPage from '../pages/store/OrderConfirmationPage';
import CustomerDashboard from '../pages/customer/CustomerDashboard';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';
import AdminLoginPage from '../pages/auth/AdminLoginPage';
import ShowcasePage from '../pages/Showcase/ShowcasePage';

// Admin Operations Console
import AdminLayout from '../pages/admin/AdminLayout';
import AdminOverviewPage from '../pages/admin/AdminOverviewPage';
import AdminOrdersPage from '../pages/admin/AdminOrdersPage';
import AdminOrderDetailPage from '../pages/admin/AdminOrderDetailPage';
import AdminInventoryPage from '../pages/admin/AdminInventoryPage';
import AdminCatalogPage from '../pages/admin/AdminCatalogPage';
import AdminCatalogFormPage from '../pages/admin/AdminCatalogFormPage';
import AdminProductFormPage from '../pages/admin/AdminProductFormPage';
import AdminCustomersPage from '../pages/admin/AdminCustomersPage';
import AdminCustomerDetailPage from '../pages/admin/AdminCustomerDetailPage';
import AdminUsersPage from '../pages/admin/AdminUsersPage';
import AdminProfilePage from '../pages/admin/AdminProfilePage';
import AdminTicketsPage from '../pages/admin/AdminTicketsPage';

export default function AppRoutes() {
  const { authLoading } = useAuth();

  if (authLoading) {
    return (
      <div style={{ position: 'relative', minHeight: '100vh' }}>
        <OverlayLoader
          message="Restoring your session..."
          subtext="Verifying CartFlow credentials"
        />
      </div>
    );
  }

  return (
    <Routes>
      {/* 1. Customer Storefront Layout (Public Experience) */}
      <Route element={<StorefrontLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/product/:id" element={<ProductDetailPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/order-confirmation" element={<OrderConfirmationPage />} />
        <Route path="/account" element={<CustomerDashboard />} />
        {/* UI Kit & Component Workshop */}
        <Route path="/components" element={<ShowcasePage />} />
      </Route>

      {/* Standalone Full-Page Auth Routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      {/* 2. Hidden Admin Gate (Direct non-public path with credentials prompt) */}
      <Route path="/admin-portal" element={<AdminLoginPage />} />

      {/* 3. Dedicated Admin & Operations Console (BattleOne Workspace) */}
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="/admin/overview" replace />} />
        <Route path="overview" element={<AdminOverviewPage />} />
        <Route path="console" element={<Navigate to="/admin/overview" replace />} />
        <Route path="orders" element={<AdminOrdersPage />} />
        <Route path="orders/:id" element={<AdminOrderDetailPage />} />
        <Route path="inventory" element={<AdminInventoryPage />} />
        <Route path="catalog" element={<AdminCatalogPage />} />
        <Route path="catalog/new" element={<AdminCatalogFormPage />} />
        <Route path="catalog/:id" element={<AdminCatalogFormPage />} />
        <Route path="catalog/:id/edit" element={<AdminCatalogFormPage />} />
        <Route path="inventory/new" element={<AdminProductFormPage />} />
        <Route path="inventory/:id" element={<AdminProductFormPage />} />
        <Route path="inventory/:id/edit" element={<AdminProductFormPage />} />
        <Route path="logistics" element={<Navigate to="/admin/orders" replace />} />
        <Route path="customers" element={<AdminCustomersPage />} />
        <Route path="customers/:id" element={<AdminCustomerDetailPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="tickets" element={<AdminTicketsPage />} />
        <Route path="profile" element={<AdminProfilePage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
