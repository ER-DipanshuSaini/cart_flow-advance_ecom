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
