import { apiRequest } from './api';

export function registerCustomerApi(payload) {
  return apiRequest('/auth/register/', {
    method: 'POST',
    body: payload,
    authScope: null,
  });
}

export function resendRegisterOtpApi(email) {
  return apiRequest('/auth/register/resend-otp/', {
    method: 'POST',
    body: { email },
    authScope: null,
  });
}

export function verifyRegisterOtpApi(payload) {
  return apiRequest('/auth/register/verify-otp/', {
    method: 'POST',
    body: payload,
    authScope: null,
  });
}

export function loginCustomerApi(payload) {
  return apiRequest('/auth/login/', {
    method: 'POST',
    body: payload,
    authScope: null,
  });
}

export function loginAdminApi(payload) {
  return apiRequest('/auth/admin/login/', {
    method: 'POST',
    body: payload,
    authScope: null,
  });
}

export function forgotPasswordSendOtpApi(email) {
  return apiRequest('/auth/forgot-password/send-otp/', {
    method: 'POST',
    body: { email },
    authScope: null,
  });
}

export function forgotPasswordVerifyOtpApi(payload) {
  return apiRequest('/auth/forgot-password/verify-otp/', {
    method: 'POST',
    body: payload,
    authScope: null,
  });
}

export function forgotPasswordResetApi(payload) {
  return apiRequest('/auth/forgot-password/reset/', {
    method: 'POST',
    body: payload,
    authScope: null,
  });
}

export function fetchMeApi(authScope = 'customer') {
  return apiRequest('/auth/me/', { method: 'GET', authScope });
}

export function updateMeApi(payload, authScope = 'customer') {
  const isMultipart = payload instanceof FormData;
  return apiRequest('/auth/me/', {
    method: 'PATCH',
    body: payload,
    authScope,
    isMultipart,
  });
}

export function changePasswordApi(payload, authScope = 'customer') {
  return apiRequest('/auth/change-password/', {
    method: 'POST',
    body: payload,
    authScope,
  });
}

export function listAddressesApi() {
  return apiRequest('/addresses/', { method: 'GET', authScope: 'customer' });
}

export function mapApiAddress(a) {
  if (!a) return null;
  return {
    id: a.id,
    label: a.label || 'Home',
    name: a.full_name || '',
    phone: a.phone || '',
    address: a.line1 || '',
    landmark: a.line2 || '',
    city: a.city || '',
    state: a.state || '',
    postalCode: a.pincode || '',
    country: a.country || 'India',
    isDefault: Boolean(a.is_default),
  };
}

export function createAddressApi(payload) {
  return apiRequest('/addresses/', {
    method: 'POST',
    body: payload,
    authScope: 'customer',
  });
}

export function updateAddressApi(id, payload) {
  return apiRequest(`/addresses/${id}/`, {
    method: 'PATCH',
    body: payload,
    authScope: 'customer',
  });
}

export function deleteAddressApi(id) {
  return apiRequest(`/addresses/${id}/`, {
    method: 'DELETE',
    authScope: 'customer',
  });
}

export function getCustomerDashboardCountsApi() {
  return apiRequest('/dashboard/counts/', {
    method: 'GET',
    authScope: 'customer',
  });
}

export function getAdminSidebarCountsApi() {
  return apiRequest('/admin/sidebar/counts/', {
    method: 'GET',
    authScope: 'admin',
  });
}

export function listAdminUsersApi(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return apiRequest(`/admin/users/${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function createAdminUserApi(payload) {
  const isMultipart = payload instanceof FormData;
  return apiRequest('/admin/users/', {
    method: 'POST',
    body: payload,
    authScope: 'admin',
    isMultipart,
  });
}

export function updateAdminUserApi(id, payload) {
  const isMultipart = payload instanceof FormData;
  return apiRequest(`/admin/users/${id}/`, {
    method: 'PATCH',
    body: payload,
    authScope: 'admin',
    isMultipart,
  });
}

export function suspendAdminUserApi(id) {
  return apiRequest(`/admin/users/${id}/suspend/`, {
    method: 'POST',
    authScope: 'admin',
  });
}

export function reactivateAdminUserApi(id) {
  return apiRequest(`/admin/users/${id}/reactivate/`, {
    method: 'POST',
    authScope: 'admin',
  });
}

export function listAdminCustomersApi(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return apiRequest(`/admin/customers/${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function getAdminCustomerApi(id) {
  return apiRequest(`/admin/customers/${id}/`, {
    method: 'GET',
    authScope: 'admin',
  });
}
