import { apiRequest } from './api';
import { mapApiAddress } from './accountsApi';
import { getColorLabel } from '../data/inventoryProducts';
import { STORE_CONFIG } from '../config/storeConfig';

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

const ORDER_STAGE_MAP = {
  Confirmed: 1,
  Package: 2,
  Dispatch: 3,
  Delivered: 4,
};

const COURIER_TEXT_MAP = {
  Confirmed: 'CartFlow Express • Dispatching Soon',
  Package: 'Packed & Ready for Dispatch',
  Dispatch: 'Out for Delivery • CartFlow Express',
  Delivered: 'Delivered by CartFlow Express',
};

export function mapCustomerOrder(o) {
  if (!o) return null;
  const createdDate = o.created_at ? new Date(o.created_at) : null;
  const dateStr = createdDate
    ? createdDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Recent';
  const createdAtStr = createdDate
    ? createdDate.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : dateStr;

  let estimatedDelivery = '';
  if (createdDate && o.status !== 'Delivered' && o.status !== 'Cancelled') {
    const eta = new Date(createdDate);
    eta.setDate(eta.getDate() + STORE_CONFIG.STANDARD_DELIVERY_DAYS);
    estimatedDelivery = eta.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  const cancelEvent = Array.isArray(o.timeline)
    ? o.timeline.find((ev) => ev.title === 'Order Cancelled')
    : null;
  const paymentRecord = o.payment || null;

  return {
    dbId: o.id,
    id: o.order_number || `CF-${o.id}`,
    date: dateStr,
    createdAt: createdAtStr,
    total: Number(o.total || 0),
    subtotal: Number(o.subtotal || 0),
    shippingFee: Number(o.shipping_fee || 0),
    taxFee: 0,
    couponDiscount: 0,
    status: o.status || 'Confirmed',
    currentStage: ORDER_STAGE_MAP[o.status] || 1,
    courier: COURIER_TEXT_MAP[o.status] || 'CartFlow Express',
    estimatedDelivery,
    cancelReason: cancelEvent?.description || '',
    paymentMethod: o.payment_method === 'COD' ? 'cod' : 'online',
    gatewayResponse: paymentRecord
      ? {
          gateway:
            paymentRecord.gateway === 'COD'
              ? 'Cash on Delivery (COD)'
              : paymentRecord.gateway || 'Online',
          transactionId: paymentRecord.transaction_id || `TXN-${o.order_number || o.id}`,
          method: paymentRecord.method_label || 'Standard',
          paymentState: paymentRecord.status || o.payment_status || 'Pending',
          status: 'SUCCESS',
        }
      : {
          gateway: o.payment_method === 'COD' ? 'Cash on Delivery (COD)' : 'Online',
          transactionId: `TXN-${o.order_number || o.id}`,
          method: o.payment_method === 'COD' ? 'Cash / UPI at Doorstep' : 'UPI / Card / NetBanking',
          paymentState: o.payment_status || 'Pending',
          status: 'SUCCESS',
        },
    deliveryAddress: o.address ? mapApiAddress(o.address) : null,
    items: (o.items || []).map((item) => {
      const rawColor = String(item.color || '').toLowerCase();
      const hasColor = Boolean(rawColor && rawColor !== 'no-color');
      return {
        id: item.product_id,
        variantId: item.variant_id,
        title: item.product_title || '',
        size: item.size || 'Standard',
        color: hasColor ? getColorLabel(rawColor) : '',
        colorHex: hasColor ? rawColor : '',
        price: Number(item.unit_price || 0),
        qty: Number(item.quantity || 1),
        image: item.product_image || '/placeholder-product.svg',
      };
    }),
  };
}
