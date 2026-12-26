import { apiRequest } from './api';
import { getColorLabel } from '../data/inventoryProducts';

export function getCartApi() {
  return apiRequest('/cart/', {
    method: 'GET',
    authScope: 'customer',
  });
}

export function syncCartApi(items = []) {
  return apiRequest('/cart/sync/', {
    method: 'POST',
    body: { items },
    authScope: 'customer',
  });
}

export function addCartItemApi(variantId, quantity = 1) {
  return apiRequest('/cart/items/', {
    method: 'POST',
    body: { variant_id: variantId, quantity },
    authScope: 'customer',
  });
}

export function updateCartItemApi(cartItemId, quantity) {
  return apiRequest(`/cart/items/${cartItemId}/`, {
    method: 'PATCH',
    body: { quantity },
    authScope: 'customer',
  });
}

export function removeCartItemApi(cartItemId) {
  return apiRequest(`/cart/items/${cartItemId}/`, {
    method: 'DELETE',
    authScope: 'customer',
  });
}

export function clearCartApi() {
  return apiRequest('/cart/', {
    method: 'DELETE',
    authScope: 'customer',
  });
}

export function mapCartItem(item) {
  if (!item) return null;
  const size = item.size || 'Standard';
  const rawColor = String(item.color || '').toLowerCase();
  const hasColor = Boolean(rawColor && rawColor !== 'no-color');
  const variantLabel = hasColor ? `${size} • ${getColorLabel(rawColor)}` : size;

  const price = Number(item.unit_price || 0);
  const mrp = Number(item.mrp || 0);

  return {
    id: item.product_id,
    cartItemId: item.id,
    variantId: item.variant_id,
    title: item.product_title || '',
    variant: variantLabel,
    size,
    color: rawColor,
    stockQty: Number(item.stock_qty ?? 0),
    price,
    originalPrice: mrp > price ? mrp : undefined,
    quantity: Number(item.quantity || 1),
    imageUrl: item.product_image || '/placeholder-product.svg',
  };
}
