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
  'Return Initiated': 5,
  'Return Pickup': 6,
  'Return Complete': 7,
};

const COURIER_TEXT_MAP = {
  Confirmed: 'CartFlow Express • Dispatching Soon',
  Package: 'Packed & Ready for Dispatch',
  Dispatch: 'Out for Delivery • CartFlow Express',
  Delivered: 'Delivered by CartFlow Express',
  'Return Initiated': 'Return requested • Pickup scheduled shortly',
  'Return Pickup': 'Return pickup in progress • CartFlow Express',
  'Return Complete': 'Return completed • Refund processed',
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
    ? o.timeline.find((ev) => ev.title === 'Order Cancelled' || ev.title === 'Cancelled')
    : null;
  const paymentRecord = o.payment || null;

  // Preserve highest fulfillment stage reached before cancellation
  let currentStage = ORDER_STAGE_MAP[o.status] || 1;
  if (o.status === 'Cancelled' && Array.isArray(o.timeline)) {
    const timelineTitles = o.timeline.map((ev) => String(ev.title || '').toLowerCase());
    if (timelineTitles.some((t) => t.includes('dispatch'))) {
      currentStage = 3;
    } else if (timelineTitles.some((t) => t.includes('package'))) {
      currentStage = 2;
    } else {
      currentStage = 1;
    }
  }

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
    currentStage,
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
        userReview: item.user_review || null,
      };
    }),
  };
}

// --- Admin Orders ---
export function getAdminOverviewAnalyticsApi(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const qs = new URLSearchParams(clean).toString();
  return apiRequest(`/admin/analytics/overview/${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function getAdminOrdersAnalyticsApi(period = 'All') {
  const qs = new URLSearchParams({ period }).toString();
  return apiRequest(`/admin/orders/analytics/?${qs}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function listAdminOrdersApi(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'all')
  );
  const qs = new URLSearchParams(clean).toString();
  return apiRequest(`/admin/orders/${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function getAdminOrderApi(id) {
  return apiRequest(`/admin/orders/${id}/`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function updateAdminOrderApi(id, payload) {
  return apiRequest(`/admin/orders/${id}/`, {
    method: 'PATCH',
    body: payload,
    authScope: 'admin',
  });
}

export function mapAdminOrder(o) {
  if (!o) return null;
  const createdDate = o.created_at ? new Date(o.created_at) : null;
  const dateStr = createdDate
    ? createdDate.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'Recent';

  const addr = o.address || null;
  const shippingAddress = addr
    ? [
        addr.line1,
        addr.line2,
        `${addr.city || ''}${addr.state ? `, ${addr.state}` : ''}${addr.pincode ? ` - ${addr.pincode}` : ''}`,
      ]
        .filter(Boolean)
        .join(', ')
    : `${o.shipping_city || ''}${o.shipping_state ? `, ${o.shipping_state}` : ''}`;

  const paymentRecord = o.payment || null;
  const itemsList = (o.items || []).map((item) => {
    const rawColor = String(item.color || '').toLowerCase();
    const hasColor = Boolean(rawColor && rawColor !== 'no-color');
    const size = item.size || 'Standard';
    const colorName = hasColor ? getColorLabel(rawColor) : '';
    return {
      id: item.id,
      productId: item.product_id,
      title: item.product_title || '',
      variant: colorName ? `${size} • ${colorName}` : size,
      size,
      color: colorName,
      colorHex: hasColor ? rawColor : '',
      price: Number(item.unit_price || 0),
      qty: Number(item.quantity || 1),
      image: item.product_image || '/placeholder-product.svg',
    };
  });

  const timeline = (o.timeline || []).map((ev) => ({
    id: ev.id,
    title: ev.title,
    description: ev.description || '',
    timestamp: ev.created_at
      ? new Date(ev.created_at).toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : dateStr,
    tone: ev.title?.toLowerCase().includes('cancel') ? 'address' : 'order',
  }));

  return {
    dbId: o.id,
    id: o.order_number || `CF-${o.id}`,
    customer: o.customer_name || 'Customer',
    email: o.customer_email || '',
    phone: addr?.phone || '',
    date: dateStr,
    rawCreatedAt: o.created_at || '',
    status: o.status || 'Confirmed',
    paymentStatus: o.payment_status || 'Pending',
    payment:
      paymentRecord?.gateway ||
      (o.payment_method === 'COD' ? 'Cash on Delivery (COD)' : 'Online'),
    paymentDetail: paymentRecord,
    subtotal: Number(o.subtotal || 0),
    shippingFee: Number(o.shipping_fee || 0),
    total: Number(o.total || 0),
    itemCount: Number(o.item_count ?? itemsList.reduce((s, i) => s + i.qty, 0)),
    itemsSummary: o.items_summary || itemsList.map((i) => `${i.title} x${i.qty}`).join(', '),
    itemsList,
    shippingAddress,
    addressDetails: addr
      ? mapApiAddress(addr)
      : {
          city: o.shipping_city || '',
          state: o.shipping_state || '',
        },
    courier: 'CartFlow Express',
    service: 'In-House Logistics',
    waybill: '',
    timeline,
  };
}
