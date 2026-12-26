/**
 * Centralized Storefront Configuration
 *
 * ⚠️ WARNING — KEEP IN SYNC WITH BACKEND:
 * If you change any shared limit or threshold here, you MUST also update the
 * matching value in:
 *   backend/cart_flow_drf/config/store_config.py
 *
 * Shared keys that MUST match on both Frontend and Backend:
 *   - MAX_CART_ITEM_QTY
 *   - MAX_REVIEW_IMAGES
 *   - MAX_REVIEW_COMMENT_LENGTH
 *   - FREE_SHIPPING_THRESHOLD / STANDARD_SHIPPING_FEE (sync with orders/views.py if enforced)
 *
 * Mismatched values between frontend UI and backend API validation can cause
 * failed requests, broken checkout/cart states, or runtime errors/crashes.
 */

export const STORE_CONFIG = {
  // Maximum quantity a customer can add/select for a single variant (capped by available stock)
  MAX_CART_ITEM_QTY: 10,

  // Shipping rules (INR)
  FREE_SHIPPING_THRESHOLD: 1999,
  STANDARD_SHIPPING_FEE: 99,
  STANDARD_DELIVERY_DAYS: 7,

  // Product review limits (kept in sync with backend config/store_config.py)
  MAX_REVIEW_IMAGES: 4,
  MAX_REVIEW_COMMENT_LENGTH: 600,

  // Standard toast notification auto-dismiss duration (ms)
  DEFAULT_TOAST_DURATION_MS: 5000,
};
