import { apiRequest, getStoredTokens } from './api';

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

// --- Storefront Catalogs & Products ---
export function listStorefrontCatalogsApi(params = {}) {
  return apiRequest(`/store/catalogs/${buildQuery(params)}`, {
    method: 'GET',
    authScope: null,
  });
}

export function listStorefrontProductsApi(params = {}) {
  return apiRequest(`/store/products/${buildQuery(params)}`, {
    method: 'GET',
    authScope: null,
  });
}

export function getStorefrontProductApi(id) {
  const hasCustomerToken = Boolean(getStoredTokens('customer')?.access);
  return apiRequest(`/store/products/${id}/`, {
    method: 'GET',
    authScope: hasCustomerToken ? 'customer' : null,
  });
}

export function getRelatedStorefrontProductsApi(id) {
  return apiRequest(`/store/products/${id}/related/`, {
    method: 'GET',
    authScope: null,
  });
}

// --- Storefront Product Reviews ---
export function listProductReviewsApi(productId) {
  const hasCustomerToken = Boolean(getStoredTokens('customer')?.access);
  return apiRequest(`/store/products/${productId}/reviews/`, {
    method: 'GET',
    authScope: hasCustomerToken ? 'customer' : null,
  });
}

export function submitProductReviewApi(productId, { rating, comment, images = [] }) {
  const formData = new FormData();
  formData.append('rating', String(rating));
  formData.append('comment', comment || '');
  images.forEach((img) => {
    if (img?.file) {
      formData.append('images', img.file);
    }
  });
  return apiRequest(`/store/products/${productId}/reviews/`, {
    method: 'POST',
    body: formData,
    isMultipart: true,
    authScope: 'customer',
  });
}

export function markReviewHelpfulApi(reviewId) {
  return apiRequest(`/store/reviews/${reviewId}/helpful/`, {
    method: 'POST',
    authScope: 'customer',
  });
}

export function mapProductReview(r) {
  if (!r) return null;
  const formattedDate = r.created_at
    ? new Date(r.created_at).toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      })
    : 'Recent';
  return {
    id: r.id,
    userId: r.user_id,
    userName: r.user_name || 'Verified Buyer',
    avatar: r.avatar || 'V',
    rating: Number(r.rating || 0),
    comment: r.comment || '',
    date: formattedDate,
    createdAt: r.created_at || '',
    verifiedBuyer: Boolean(r.verified_buyer),
    helpfulCount: Number(r.helpful_count || 0),
    helpfulByMe: Boolean(r.helpful_by_me),
    isOwn: Boolean(r.is_own),
    images: (r.images || []).map((img) => ({
      id: img.id,
      url: img.url,
    })),
  };
}

// --- Customer Wishlist ---
export function listWishlistApi(params = {}) {
  return apiRequest(`/wishlist/${buildQuery(params)}`, {
    method: 'GET',
    authScope: 'customer',
  });
}

export function toggleWishlistApi(productId) {
  return apiRequest('/wishlist/toggle/', {
    method: 'POST',
    body: { product_id: productId },
    authScope: 'customer',
  });
}

const FALLBACK_STORE_IMG = '/placeholder-product.svg';

export function mapStorefrontProduct(p) {
  if (!p) return null;
  const parsedTags = Array.isArray(p.tags)
    ? p.tags
    : String(p.tags || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

  const variants = [];
  const sizeSet = [];
  const colorSet = new Set();
  (p.sizes || []).forEach((s) => {
    if (s.size) sizeSet.push(s.size);
    (s.colors || []).forEach((c) => {
      const color = String(c.color || '').toLowerCase();
      if (color) colorSet.add(color);
      const stockStatus = c.stock_status ?? (Number(c.qty || 0) > 0 ? 'In Stock' : 'Out of Stock');
      const lowMatch = String(stockStatus).match(/^Only\s+(\d+)\s+left$/i);
      const derivedQty =
        c.qty !== undefined && c.qty !== null
          ? Number(c.qty)
          : lowMatch
            ? Number(lowMatch[1])
            : stockStatus === 'Out of Stock'
              ? 0
              : undefined;
      variants.push({
        id: c.id,
        key: `${s.size}__${color}`,
        size: s.size,
        color,
        stockStatus,
        inStock: stockStatus !== 'Out of Stock',
        qty: derivedQty,
      });
    });
  });

  const galleryImages = (p.images || []).map((img) => img.image).filter(Boolean);
  const price = Number(p.selling_price || 0);
  const originalPrice = Number(p.mrp || 0);
  const inStock =
    p.in_stock !== undefined
      ? Boolean(p.in_stock)
      : variants.some((v) => v.inStock);

  return {
    id: p.id,
    title: p.title || '',
    catalogId: p.catalog,
    category: p.catalog_name || 'Collection',
    supplier: p.supplier_name || '',
    price,
    originalPrice: originalPrice > price ? originalPrice : undefined,
    imageUrl: p.primary_image || galleryImages[0] || FALLBACK_STORE_IMG,
    galleryImages: galleryImages.length > 0 ? galleryImages : [p.primary_image || FALLBACK_STORE_IMG],
    inStock,
    isWishlisted: Boolean(p.is_wishlisted),
    tags: parsedTags,
    badge: parsedTags[0] || '',
    sizes: sizeSet,
    defaultSize: (p.sizes || []).find((s) => s.is_default)?.size || sizeSet[0] || '',
    colors: Array.from(colorSet).filter((c) => c && c !== 'no-color'),
    variants,
    shortDescription: p.short_description || '',
    description: p.description || '',
    careInstructions: (p.care_instructions || []).map((ci) => ({
      title: ci.heading || '',
      description: ci.description || '',
    })),
    faqs: (p.faqs || []).map((f) => ({
      q: f.question || '',
      a: f.answer || '',
    })),
    relatedProducts: Array.isArray(p.related_products)
      ? p.related_products.map(mapStorefrontProduct).filter(Boolean)
      : [],
    rating: Number(p.rating || 0),
    reviewCount: Number(p.review_count || 0),
  };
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
