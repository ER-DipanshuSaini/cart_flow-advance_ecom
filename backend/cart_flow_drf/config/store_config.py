"""
Centralized Storefront & Cart Business Configuration.

⚠️ WARNING — KEEP IN SYNC WITH FRONTEND:
If you change any shared limit or threshold here, you MUST also update the
matching value in:
  frontend/cart_flow_fe/src/config/storeConfig.js

Shared keys that MUST match on both Backend and Frontend:
  - MAX_CART_ITEM_QTY
  - SHIPPING_FEE
  - MAX_REVIEW_IMAGES
  - MAX_REVIEW_COMMENT_LENGTH
  - LOW_STOCK_DISPLAY_THRESHOLD (frontend parses "Only <qty> left")

Mismatched values between backend validation and frontend UI can cause
request rejections, broken UX, or runtime errors/crashes.
"""

# Maximum quantity of a single product variant allowed in a cart or order.
MAX_CART_ITEM_QTY = 10

# Flat shipping fee in INR (0 means FREE shipping)
SHIPPING_FEE = 0

# Stock thresholds used by StorefrontVariantSerializer.get_stock_status:
# - qty <= 0: "Out of Stock"
# - 1..LOW_STOCK_DISPLAY_THRESHOLD: "Only <qty> left"
# - (LOW + 1)..LIMITED_STOCK_DISPLAY_THRESHOLD: "Limited Stock"
# - > LIMITED_STOCK_DISPLAY_THRESHOLD: "In Stock"
LOW_STOCK_DISPLAY_THRESHOLD = 10
LIMITED_STOCK_DISPLAY_THRESHOLD = 15

# Product reviews & related products limits
MAX_REVIEW_IMAGES = 4
MAX_REVIEW_COMMENT_LENGTH = 600
MAX_RELATED_PRODUCTS = 4
