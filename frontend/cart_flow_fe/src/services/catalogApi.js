import { apiRequest } from './api';

function buildQuery(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const qs = new URLSearchParams(clean).toString();
  return qs ? `?${qs}` : '';
}

// --- Admin Suppliers ---
export function listAdminSupplierOptionsApi() {
  return apiRequest('/admin/suppliers/options/', {
    method: 'GET',
    authScope: 'admin',
  });
}

export function listAdminSuppliersApi(params = {}) {
  return apiRequest(`/admin/suppliers/${buildQuery(params)}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function createAdminSupplierApi(payload) {
  return apiRequest('/admin/suppliers/', {
    method: 'POST',
    body: payload,
    authScope: 'admin',
  });
}

export function updateAdminSupplierApi(id, payload) {
  return apiRequest(`/admin/suppliers/${id}/`, {
    method: 'PATCH',
    body: payload,
    authScope: 'admin',
  });
}

export function deleteAdminSupplierApi(id) {
  return apiRequest(`/admin/suppliers/${id}/`, {
    method: 'DELETE',
    authScope: 'admin',
  });
}

// --- Admin Catalogs ---
export function listAdminCatalogOptionsApi() {
  return apiRequest('/admin/catalogs/options/', {
    method: 'GET',
    authScope: 'admin',
  });
}

export function listAdminCatalogsApi(params = {}) {
  return apiRequest(`/admin/catalogs/${buildQuery(params)}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function getAdminCatalogApi(id) {
  return apiRequest(`/admin/catalogs/${id}/`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function createAdminCatalogApi(payload) {
  const isMultipart = payload instanceof FormData;
  return apiRequest('/admin/catalogs/', {
    method: 'POST',
    body: payload,
    authScope: 'admin',
    isMultipart,
  });
}

export function updateAdminCatalogApi(id, payload) {
  const isMultipart = payload instanceof FormData;
  return apiRequest(`/admin/catalogs/${id}/`, {
    method: 'PATCH',
    body: payload,
    authScope: 'admin',
    isMultipart,
  });
}

export function deleteAdminCatalogApi(id) {
  return apiRequest(`/admin/catalogs/${id}/`, {
    method: 'DELETE',
    authScope: 'admin',
  });
}

// --- Admin Products ---
export function listAdminProductsApi(params = {}) {
  return apiRequest(`/admin/products/${buildQuery(params)}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function getAdminProductApi(id) {
  return apiRequest(`/admin/products/${id}/`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function createAdminProductApi(payload) {
  return apiRequest('/admin/products/', {
    method: 'POST',
    body: payload,
    authScope: 'admin',
  });
}

export function updateAdminProductApi(id, payload) {
  return apiRequest(`/admin/products/${id}/`, {
    method: 'PATCH',
    body: payload,
    authScope: 'admin',
  });
}

export function deleteAdminProductApi(id) {
  return apiRequest(`/admin/products/${id}/`, {
    method: 'DELETE',
    authScope: 'admin',
  });
}

export function uploadAdminProductImageApi(productId, formData) {
  return apiRequest(`/admin/products/${productId}/upload_image/`, {
    method: 'POST',
    body: formData,
    authScope: 'admin',
    isMultipart: true,
  });
}

// --- Admin Inventory Variants ---
export function listAdminInventoryApi(params = {}) {
  return apiRequest(`/admin/inventory/${buildQuery(params)}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function updateAdminInventoryApi(variantId, payload) {
  return apiRequest(`/admin/inventory/${variantId}/`, {
    method: 'PATCH',
    body: payload,
    authScope: 'admin',
  });
}
