import { apiRequest } from './api';

export function placeOrderApi({ addressId, paymentMethod, paymentGateway }) {
  return apiRequest('/orders/checkout/', {
    method: 'POST',
    body: {
      address_id: addressId,
      payment_method: paymentMethod,
      ...(paymentGateway ? { payment_gateway: paymentGateway } : {}),
    },
    authScope: 'customer',
  });
}

export function listCustomerOrdersApi(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  ).toString();
  return apiRequest(`/orders/${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    authScope: 'customer',
  });
}

export function getCustomerOrderApi(id) {
  return apiRequest(`/orders/${id}/`, {
    method: 'GET',
    authScope: 'customer',
  });
}

export function cancelCustomerOrderApi(id, reason = '') {
  return apiRequest(`/orders/${id}/cancel/`, {
    method: 'POST',
    body: { reason },
    authScope: 'customer',
  });
}
