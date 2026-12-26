import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Star,
  ShoppingBag,
  ArrowRight,
  Minus,
  Plus,
  Heart,
  Share2,
  Droplets,
  Wind,
  Sparkles,
  ShieldCheck,
  ChevronUp,
  ChevronDown,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Info,
  HelpCircle,
  FileText
} from 'lucide-react';
import {
  NO_COLOR_VALUE,
  getColorLabel,
  normalizeCarePoints,
  normalizeColorHex,
} from '../../data/inventoryProducts';
import {
  getRelatedStorefrontProductsApi,
  getStorefrontProductApi,
  mapStorefrontProduct,
  toggleWishlistApi,
} from '../../services/catalogApi';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useToasts } from '../../hooks/useToasts';
import { STORE_CONFIG } from '../../config/storeConfig';
import { Button, ProductCard, ProductReviews, ToastContainer, Modal, WaveLoader, sanitizeRichHtml, stripHtmlTags } from '../../components/ui';
import EmptyState from '../../components/common/EmptyState';
import './StorePages.css';

function getCareIcon(title = '') {
  const t = String(title).toLowerCase();
  if (t.includes('wash') || t.includes('clean') || t.includes('bleach') || t.includes('water')) {
    return Droplets;
  }
  if (t.includes('dry') || t.includes('air') || t.includes('sun')) {
    return Wind;
  }
  if (t.includes('iron') || t.includes('steam') || t.includes('press') || t.includes('finish')) {
    return Sparkles;
  }
  return ShieldCheck;
}

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { customer } = useAuth();

  const [product, setProduct] = useState(null);
  const [loadingProduct, setLoadingProduct] = useState(true);
  const [productError, setProductError] = useState('');
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loadingRelated, setLoadingRelated] = useState(true);

  const fetchProductDetails = () => {
    setLoadingProduct(true);
    setLoadingRelated(true);
    setProductError('');
    setRelatedProducts([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    Promise.all([
      getStorefrontProductApi(id),
      getRelatedStorefrontProductsApi(id).catch(() => ({ data: [] })),
    ])
      .then(([detailRes, relatedRes]) => {
        const mapped = detailRes?.data ? mapStorefrontProduct(detailRes.data) : null;
        setProduct(mapped);
        setIsWishlisted(Boolean(mapped?.isWishlisted));
        const relatedRows = Array.isArray(relatedRes?.data) ? relatedRes.data : [];
        setRelatedProducts(relatedRows.map(mapStorefrontProduct).filter(Boolean));
      })
      .catch((err) => {
        setProduct(null);
        setRelatedProducts([]);
        if (err?.statusCode !== 404) {
          setProductError(err?.message || 'Could not load product details. Please try again.');
        }
      })
      .finally(() => {
        setLoadingProduct(false);
        setLoadingRelated(false);
      });
  };

  useEffect(() => {
    fetchProductDetails();
  }, [id]);

  // Gallery Images (Admin uploaded gallery or clean product placeholder)
  const galleryImages = useMemo(() => {
    if (!product) return ['/placeholder-product.svg'];
    const customList = Array.from(
      new Set([product.imageUrl, ...(product.galleryImages || [])].filter(Boolean))
    );
    return customList.length > 0 ? customList : ['/placeholder-product.svg'];
  }, [product]);

  const defaultProductSize =
    (product?.defaultSize && product.sizes.includes(product.defaultSize)
      ? product.defaultSize
      : product?.sizes?.[0]) || '';

  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState(defaultProductSize);
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);

  const colorsForSelectedSize = useMemo(() => {
    if (!product) return [];
    const sizeVariants = (product.variants || []).filter(
      (v) => !selectedSize || v.size === selectedSize
    );
    const seen = new Set();
    const list = [];
    sizeVariants.forEach((v) => {
      const col = normalizeColorHex(v.color);
      if (col && !seen.has(col)) {
        seen.add(col);
        list.push(col);
      }
    });
    return list;
  }, [product, selectedSize]);

  useEffect(() => {
    setActiveImgIndex(0);
    setSelectedSize(defaultProductSize);
    const defaultVariants = (product?.variants || []).filter(
      (v) => !defaultProductSize || v.size === defaultProductSize
    );
    const firstColor = defaultVariants[0]?.color
      ? normalizeColorHex(defaultVariants[0].color)
      : product?.colors?.[0] || '';
    setSelectedColor(firstColor);
    setQuantity(1);
  }, [id, product, defaultProductSize]);

  useEffect(() => {
    if (colorsForSelectedSize.length === 0) return;
    const norm = normalizeColorHex(selectedColor);
    if (!colorsForSelectedSize.includes(norm)) {
      setSelectedColor(colorsForSelectedSize[0]);
    }
  }, [colorsForSelectedSize, selectedColor]);

  const [isWishlisted, setIsWishlisted] = useState(false);
  const [fullViewOpen, setFullViewOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('details');
  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const { toasts, addToast, removeToast } = useToasts();
  const [thumbsOverflow, setThumbsOverflow] = useState(false);
  const thumbsListRef = useRef(null);

  // Stock & Short Description (variant-aware)
  const selectedVariant = Array.isArray(product?.variants)
    ? product.variants.find(
      (v) =>
        v.size === selectedSize &&
        normalizeColorHex(v.color) === normalizeColorHex(selectedColor)
    )
    : null;
  const isOutOfStock = selectedVariant
    ? !selectedVariant.inStock
    : !product || !product.inStock;
  const stockLabel =
    selectedVariant &&
    selectedVariant.stockStatus &&
    selectedVariant.stockStatus !== 'In Stock'
      ? selectedVariant.stockStatus
      : '';
  const lowMatch = stockLabel.match(/^Only\s+(\d+)\s+left$/i);
  const MAX_QTY_PER_ITEM = STORE_CONFIG.MAX_CART_ITEM_QTY;
  const maxSelectableQty = lowMatch
    ? Math.min(MAX_QTY_PER_ITEM, Number(lowMatch[1]))
    : MAX_QTY_PER_ITEM;

  useEffect(() => {
    setQuantity((q) => Math.min(Math.max(1, q), Math.max(1, maxSelectableQty)));
  }, [maxSelectableQty]);

  const shortDescription = useMemo(() => {
    if (!product) return '';
    if (product.shortDescription && product.shortDescription.trim()) {
      return product.shortDescription.trim();
    }
    const plain = stripHtmlTags(product.description);
    if (!plain) return 'No short description available for this item.';
    const words = plain.split(/\s+/);
    return words.length > 20 ? `${words.slice(0, 20).join(' ')}...` : plain;
  }, [product]);

  // Delivery Address Lookup (Customer default address or null)
  const deliveryAddress = useMemo(() => {
    if (!customer?.defaultAddress) return null;
    const addr = customer.defaultAddress;
    return {
      label: addr.label || 'Default Address',
      line: `${addr.address}${addr.landmark ? `, ${addr.landmark}` : ''}, ${addr.city} - ${addr.postalCode}`,
    };
  }, [customer]);

  // Product Care Instructions, FAQs & Specifications
  const carePoints = useMemo(() => {
    if (!product) return [];
    return normalizeCarePoints(product.careInstructions, product.care).filter(
      (pt) => pt.title || pt.description
    );
  }, [product]);

  const productFaqs = useMemo(() => {
    if (!Array.isArray(product?.faqs)) return [];
    return product.faqs.filter((item) => item?.q || item?.a);
  }, [product]);

  const specRows = useMemo(() => {
    if (!product) return [];
    const rows = [];
    if (product.category) rows.push({ label: 'Collection', value: product.category });
    if (product.supplier) rows.push({ label: 'Supplier', value: product.supplier });
    if (Array.isArray(product.sizes) && product.sizes.length > 0) {
      rows.push({ label: 'Available Sizes', value: product.sizes.join(', ') });
    }
    if (Array.isArray(product.colors) && product.colors.length > 0) {
      rows.push({
        label: 'Available Colors',
        value: product.colors.map((c) => getColorLabel(c)).join(', '),
      });
    }
    rows.push({
      label: 'Availability',
      value: product.inStock ? 'In Stock' : 'Out of Stock',
    });
    return rows;
  }, [product]);

  useEffect(() => {
    const checkOverflow = () => {
      const el = thumbsListRef.current;
      if (!el) return;
      const isVertical = window.innerWidth >= 640;
      setThumbsOverflow(
        isVertical ? el.scrollHeight > el.clientHeight + 2 : el.scrollWidth > el.clientWidth + 2
      );
    };
    checkOverflow();
    window.addEventListener('resize', checkOverflow);
    return () => window.removeEventListener('resize', checkOverflow);
  }, [galleryImages]);

  const scrollThumbnails = (direction) => {
    if (!thumbsListRef.current) return;
    const offset = direction === 'up' ? -150 : 150;
    thumbsListRef.current.scrollBy({ top: offset, left: offset, behavior: 'smooth' });
  };

  // Add to Cart
  const handleAddToCart = () => {
    const colorLabel = getColorLabel(selectedColor);
    const variantLabel = colorLabel ? `${selectedSize} • ${colorLabel}` : selectedSize;
    addToCart(product, quantity, variantLabel, selectedVariant?.id);
  };

  // Toggle Wishlist
  const handleToggleWishlist = async () => {
    if (!customer) {
      navigate('/login');
      return;
    }
    if (!product?.id) return;
    try {
      const res = await toggleWishlistApi(product.id);
      const nextState = Boolean(res?.data?.wishlisted);
      setIsWishlisted(nextState);
      addToast(
        nextState ? 'success' : 'info',
        nextState ? 'Added to Wishlist' : 'Removed from Wishlist',
        res?.message || (nextState ? `${product.title} added to wishlist.` : `${product.title} removed from wishlist.`)
      );
    } catch (err) {
      addToast('error', 'Wishlist Error', err.message || 'Could not update wishlist.');
    }
  };

  // Native OS Share Modal with Clipboard Fallback
  const handleShare = async () => {
    const shareUrl = window.location.href;
    const shareData = {
      title: product.title,
      text: `Check out ${product.title} on CartFlow`,
      url: shareUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }

    navigator.clipboard?.writeText(shareUrl);
    addToast('success', 'Link Copied', 'Product link copied to your clipboard.');
  };

  // Scroll smoothly to Reviews section
  const handleScrollToReviews = () => {
    const el = document.getElementById('cf-reviews-anchor');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Navigate to Saved Addresses or Login
  const handleAddressAction = () => {
    if (customer) {
      navigate('/account?tab=addresses');
    } else {
      navigate('/login');
    }
  };

  // Complete the Look Products (derived from tag-matched related products)
  const completeLookProducts = useMemo(() => {
    if (!product) return [];
    return relatedProducts
      .filter((p) => p.category !== product.category)
      .slice(0, 2);
  }, [product, relatedProducts]);

  if (loadingProduct) {
    return (
      <div
        className="cf-store-container cf-pdp-wrapper"
        style={{
          minHeight: '60vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1rem',
          padding: '4rem 1rem',
          color: 'var(--cf-text-muted)',
        }}
      >
        <WaveLoader size="md" variant="primary" />
        <span style={{ fontSize: '0.88rem', fontWeight: 500 }}>
          Loading product details...
        </span>
      </div>
    );
  }

  if (productError) {
    return (
      <div className="cf-store-container cf-pdp-wrapper" style={{ padding: '3rem 1rem' }}>
        <EmptyState
          icon={Info}
          title="Could Not Load Product"
          description={productError}
          actionLabel="Retry"
          onAction={fetchProductDetails}
        />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="cf-store-container cf-pdp-wrapper" style={{ padding: '3rem 1rem' }}>
        <EmptyState
          icon={ShoppingBag}
          title="Product Not Found"
          description="This item may have been archived or is currently unavailable."
          actionLabel="Back to Shop"
          onAction={() => navigate('/shop')}
        />
      </div>
    );
  }

  const discountPercent = product.originalPrice
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  return (
    <div className="cf-store-container cf-pdp-wrapper">
      <ToastContainer toasts={toasts} onClose={removeToast} />

      {/* 1. Breadcrumb Navigation Bar */}
      <nav className="cf-pdp-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <ChevronRight size={13} />
        <Link to="/shop">Catalog</Link>
        <ChevronRight size={13} />
        <Link to={`/shop?cat=${encodeURIComponent(product.category)}`}>{product.category}</Link>
        <ChevronRight size={13} />
        <span className="cf-breadcrumb-current">{product.title}</span>
      </nav>

      {/* 2. Main Product Showcase Grid */}
      <div className="cf-pdp-grid">
        {/* Gallery Column: Vertical Thumbnail Strip (slider only on overflow) + Natural-Fit Hero */}
        <div className="cf-pdp-gallery-col">
          <div className="cf-pdp-thumbs-slider-col">
            {thumbsOverflow && (
              <button
                type="button"
                className="cf-pdp-thumb-nav-btn"
                onClick={() => scrollThumbnails('up')}
                aria-label="Scroll thumbnails up"
              >
                <ChevronUp size={15} />
              </button>
            )}

            <div className="cf-pdp-thumbnails" ref={thumbsListRef}>
              {galleryImages.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`cf-pdp-thumb-btn ${idx === activeImgIndex ? 'is-active' : ''}`}
                  onClick={() => setActiveImgIndex(idx)}
                  aria-label={`View photo ${idx + 1}`}
                >
                  <img src={img} alt={`Angle ${idx + 1}`} />
                </button>
              ))}
            </div>

            {thumbsOverflow && (
              <button
                type="button"
                className="cf-pdp-thumb-nav-btn"
                onClick={() => scrollThumbnails('down')}
                aria-label="Scroll thumbnails down"
              >
                <ChevronDown size={15} />
              </button>
            )}
          </div>

          <div className="cf-pdp-main-stage-wrap">
            <div className="cf-pdp-main-img-box">
              <img
                src={galleryImages[activeImgIndex]}
                alt={product.title}
                className="cf-pdp-hero-image"
                onClick={() => setFullViewOpen(true)}
              />

              <button
                type="button"
                className="cf-pdp-zoom-trigger-btn"
                onClick={() => setFullViewOpen(true)}
                aria-label="View full screen image"
                title="Full View"
              >
                <Maximize2 size={15} />
              </button>

              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    className="cf-pdp-slider-btn cf-pdp-slider-prev"
                    onClick={() =>
                      setActiveImgIndex((prev) =>
                        (prev - 1 + galleryImages.length) % galleryImages.length
                      )
                    }
                    aria-label="Previous product photo"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    className="cf-pdp-slider-btn cf-pdp-slider-next"
                    onClick={() =>
                      setActiveImgIndex((prev) => (prev + 1) % galleryImages.length)
                    }
                    aria-label="Next product photo"
                  >
                    <ChevronRight size={18} />
                  </button>

                  <div className="cf-pdp-slider-dots">
                    {galleryImages.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className={`cf-pdp-slider-dot ${idx === activeImgIndex ? 'is-active' : ''}`}
                        onClick={() => setActiveImgIndex(idx)}
                        aria-label={`Slide ${idx + 1}`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Product Details & Purchase Form Column (Compact to match 5:6 Image Height) */}
        <div className="cf-pdp-info-col">
          <div className="cf-pdp-cat-row">
            <div className="cf-pdp-cat-meta">
              <span className="cf-pdp-category">{product.category}</span>
              <span className="cf-pdp-sku">SKU: CF-{product.id}042</span>
            </div>

            <div className="cf-pdp-top-actions">
              <button
                type="button"
                className={`cf-pdp-icon-action-btn ${isWishlisted ? 'is-active' : ''}`}
                onClick={handleToggleWishlist}
                title="Save to Wishlist"
                aria-label="Save to Wishlist"
              >
                <Heart size={17} fill={isWishlisted ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                className="cf-pdp-icon-action-btn"
                onClick={handleShare}
                title="Share Product"
                aria-label="Share Product"
              >
                <Share2 size={17} />
              </button>
            </div>
          </div>

          <h1 className="cf-pdp-title">{product.title}</h1>

          {/* Clickable Rating Line -> Smooth Scroll to Reviews */}
          <button
            type="button"
            className="cf-pdp-rating-line cf-pdp-rating-btn"
            onClick={handleScrollToReviews}
            title="Jump to Ratings & Reviews"
          >
            <div className="cf-pdp-stars">
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={14} fill="var(--cf-accent-warning)" color="var(--cf-accent-warning)" />
              ))}
            </div>
            <span className="cf-pdp-rating-val">{product.rating}</span>
            <span className="cf-pdp-review-count">({product.reviewCount} verified reviews)</span>
          </button>

          {/* Pricing Row with Strikethrough, Savings & Stock Urgency */}
          <div className="cf-pdp-price-row">
            <span className="cf-pdp-price">₹{product.price.toLocaleString('en-IN')}</span>
            {product.originalPrice && (
              <>
                <span className="cf-pdp-orig-price">₹{product.originalPrice.toLocaleString('en-IN')}</span>
                <span className="cf-pdp-discount-badge">{discountPercent}% OFF</span>
              </>
            )}
            {(isOutOfStock || stockLabel) && (
              <span className={`cf-pdp-stock-pill ${isOutOfStock ? 'is-out' : 'is-low'}`}>
                {isOutOfStock ? 'Out of Stock' : stockLabel}
              </span>
            )}
          </div>
          <span className="cf-pdp-tax-notice">Inclusive of all taxes</span>

          {/* Short Description (Max 20 Words) */}
          <p className="cf-pdp-short-desc">{shortDescription}</p>

          <div className="cf-pdp-divider" />

          {/* Color Palette Selector */}
          {colorsForSelectedSize.length > 0 && (
            <div className="cf-pdp-selector-group">
              <div className="cf-selector-label-row">
                <span className="cf-selector-label">
                  Color Palette: <strong>{getColorLabel(selectedColor || colorsForSelectedSize[0])}</strong>
                </span>
              </div>
              <div className="cf-color-dots-row">
                {colorsForSelectedSize.map((hex) => {
                  const isNoColor = hex === NO_COLOR_VALUE;
                  return (
                    <button
                      key={hex}
                      type="button"
                      className={`cf-color-dot ${normalizeColorHex(selectedColor) === hex ? 'is-selected' : ''}`}
                      style={
                        isNoColor
                          ? {
                            background:
                              'repeating-linear-gradient(-45deg, var(--cf-bg-elevated), var(--cf-bg-elevated) 4px, var(--cf-border-subtle) 4px, var(--cf-border-subtle) 6px)',
                          }
                          : { backgroundColor: hex }
                      }
                      onClick={() => {
                        setSelectedColor(hex);
                        const mappedImg = product.colorImages?.[hex];
                        if (mappedImg) {
                          const matchIdx = galleryImages.indexOf(mappedImg);
                          if (matchIdx >= 0) setActiveImgIndex(matchIdx);
                        }
                      }}
                      title={getColorLabel(hex)}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Size Selector */}
          <div className="cf-pdp-selector-group">
            <div className="cf-selector-label-row">
              <span className="cf-selector-label">
                Select Size: <strong>{selectedSize}</strong>
              </span>
            </div>
            <div className="cf-size-chips-row">
              {product.sizes.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`cf-size-chip ${selectedSize === sz ? 'is-selected' : ''}`}
                  onClick={() => setSelectedSize(sz)}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Purchase Actions: Quantity & Add to Cart */}
          <div className="cf-pdp-actions-row">
            <div className="cf-pdp-qty-counter">
              <button
                type="button"
                disabled={isOutOfStock || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                <Minus size={14} />
              </button>
              <span>{quantity}</span>
              <span
                className="cf-qty-plus-wrap"
                data-limit-tip={
                  !isOutOfStock && quantity >= maxSelectableQty
                    ? lowMatch
                      ? `Only ${maxSelectableQty} available in stock`
                      : `Max ${MAX_QTY_PER_ITEM} units per order`
                    : undefined
                }
                title={
                  !isOutOfStock && quantity >= maxSelectableQty
                    ? lowMatch
                      ? `Only ${maxSelectableQty} available in stock`
                      : `Max ${MAX_QTY_PER_ITEM} units per order`
                    : undefined
                }
              >
                <button
                  type="button"
                  disabled={isOutOfStock || quantity >= maxSelectableQty}
                  onClick={() => setQuantity((q) => Math.min(maxSelectableQty, q + 1))}
                  aria-label="Increase quantity"
                >
                  <Plus size={14} />
                </button>
              </span>
            </div>

            <Button
              variant="primary"
              size="lg"
              icon={ShoppingBag}
              onClick={handleAddToCart}
              disabled={isOutOfStock}
              className="cf-pdp-add-cart-btn"
            >
              {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
            </Button>
          </div>

          {/* Deliver To Address Card */}
          <div className="cf-pdp-deliver-card">
            <div className="cf-deliver-left">
              <MapPin size={16} className="cf-pincode-icon" />
              {deliveryAddress ? (
                <div className="cf-deliver-info">
                  <span className="cf-deliver-label">
                    Deliver to: <strong>{customer?.name}</strong> ({deliveryAddress.label})
                  </span>
                  <span className="cf-deliver-address-txt">{deliveryAddress.line}</span>
                </div>
              ) : (
                <div className="cf-deliver-info">
                  <span className="cf-deliver-label">No delivery address selected</span>
                  <span className="cf-deliver-address-txt">
                    {customer ? 'Add an address in your profile to proceed.' : 'Sign in to select or add a delivery address.'}
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              className="cf-deliver-action-btn"
              onClick={handleAddressAction}
            >
              {deliveryAddress ? 'Change' : 'Add Address'}
            </button>
          </div>
        </div>
      </div>

      {/* 2B. Full-Width Additional Details, Instructions & FAQ Container */}
      <section className="cf-pdp-full-details-section">
        <div className="cf-pdp-tabs-bar-wrap">
          <div className="cf-pdp-tabs-header" role="tablist" aria-label="Product information tabs">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'details'}
              className={`cf-pdp-tab-trigger ${activeTab === 'details' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('details')}
            >
              <FileText size={15} />
              <span>Additional Details</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'instructions'}
              className={`cf-pdp-tab-trigger ${activeTab === 'instructions' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('instructions')}
            >
              <ShieldCheck size={15} />
              <span>Care Instructions</span>
              {carePoints.length > 0 && (
                <span className="cf-pdp-tab-count">{carePoints.length}</span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'faq'}
              className={`cf-pdp-tab-trigger ${activeTab === 'faq' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('faq')}
            >
              <HelpCircle size={15} />
              <span>FAQs</span>
              {productFaqs.length > 0 && (
                <span className="cf-pdp-tab-count">{productFaqs.length}</span>
              )}
            </button>
          </div>
        </div>

        <div className="cf-pdp-full-tab-body">
          {activeTab === 'details' && (
            <div className="cf-full-details-grid">
              <div className="cf-full-desc-block cf-pdp-detail-panel">
                <h3 className="cf-full-block-title">Product Description</h3>
                {stripHtmlTags(product.description) ? (
                  <div
                    className="cf-full-desc-text cf-pdp-rich-desc"
                    dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(product.description) }}
                  />
                ) : (
                  <div className="cf-pdp-fallback-box">
                    <Info size={16} />
                    <span>No detailed description is available for this product yet.</span>
                  </div>
                )}
              </div>

              <div className="cf-full-specs-block cf-pdp-detail-panel">
                <h3 className="cf-full-block-title">Specifications</h3>
                <div className="cf-pdp-spec-rows">
                  {specRows.map((row) => (
                    <div key={row.label} className="cf-pdp-spec-row">
                      <span className="cf-pdp-spec-label">{row.label}</span>
                      <span className="cf-pdp-spec-value">{row.value}</span>
                    </div>
                  ))}
                  {Array.isArray(product.tags) && product.tags.length > 0 && (
                    <div className="cf-pdp-spec-row">
                      <span className="cf-pdp-spec-label">Tags</span>
                      <div className="cf-pdp-spec-tags">
                        {product.tags.map((tag) => (
                          <span key={tag} className="cf-pdp-spec-tag">{tag}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'instructions' && (
            <div className="cf-full-instructions-block">
              <div className="cf-pdp-section-intro">
                <div>
                  <span className="cf-pdp-intro-eyebrow">Care Protocol</span>
                  <h3 className="cf-full-block-title">Garment Care &amp; Handling Instructions</h3>
                </div>
                <p className="cf-pdp-intro-sub">
                  Follow these handling guidelines to preserve fabric texture, fit, and finish.
                </p>
              </div>
              {carePoints.length === 0 ? (
                <div className="cf-pdp-fallback-box">
                  <Info size={16} />
                  <span>No care instructions added for this product yet.</span>
                </div>
              ) : (
                <div className="cf-pdp-care-grid">
                  {carePoints.map((pt, idx) => {
                    const CareIcon = getCareIcon(pt.title);
                    return (
                      <article key={`${pt.title}-${idx}`} className="cf-pdp-care-card">
                        <div className="cf-pdp-care-card-top">
                          <span className="cf-pdp-care-icon-box" aria-hidden="true">
                            <CareIcon size={17} />
                          </span>
                          <span className="cf-pdp-care-step">
                            Step {String(idx + 1).padStart(2, '0')}
                          </span>
                        </div>
                        <h4 className="cf-pdp-care-title">{pt.title || 'Care Note'}</h4>
                        {pt.description && (
                          <p className="cf-pdp-care-desc">{pt.description}</p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'faq' && (
            <div className="cf-full-faq-block">
              <div className="cf-pdp-section-intro">
                <div>
                  <span className="cf-pdp-intro-eyebrow">Customer Guide</span>
                  <h3 className="cf-full-block-title">Frequently Asked Questions</h3>
                </div>
                <p className="cf-pdp-intro-sub">
                  Quick answers on sizing, material handling, and everyday wear.
                </p>
              </div>
              {productFaqs.length === 0 ? (
                <div className="cf-pdp-fallback-box">
                  <HelpCircle size={16} />
                  <span>No frequently asked questions available for this product yet.</span>
                </div>
              ) : (
                <div className="cf-pdp-faq-list">
                  {productFaqs.map((item, idx) => {
                    const isOpen = openFaqIndex === idx;
                    return (
                      <div key={idx} className={`cf-pdp-faq-item ${isOpen ? 'is-open' : ''}`}>
                        <button
                          type="button"
                          className="cf-pdp-faq-question"
                          onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                          aria-expanded={isOpen}
                        >
                          <span className="cf-pdp-faq-q-wrap">
                            <span className="cf-pdp-faq-num">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span>{item.q}</span>
                          </span>
                          <span className="cf-faq-icon-pill" aria-hidden="true">
                            <ChevronDown size={16} className="cf-faq-chevron" />
                          </span>
                        </button>
                        <div
                          className={`cf-pdp-faq-collapse ${isOpen ? 'is-open' : ''}`}
                          aria-hidden={!isOpen}
                        >
                          <div className="cf-pdp-faq-collapse-inner">
                            <div className="cf-pdp-faq-answer-wrap">
                              <p className="cf-pdp-faq-answer">{item.a}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 3. Complete The Look / Curated Outfit Pairings */}
      {completeLookProducts.length > 0 && (
        <section className="cf-pdp-complete-look-section">
          <div className="cf-section-title-row">
            <div>
              <span className="cf-section-pretitle">Curated Styling</span>
              <h2 className="cf-section-headline">Complete The Look</h2>
            </div>
            <span className="cf-pdp-look-tag">Style Advice by CartFlow Atelier</span>
          </div>

          <div className="cf-pdp-pairing-grid">
            {completeLookProducts.map((item) => (
              <div key={item.id} className="cf-pdp-pairing-card">
                <Link to={`/product/${item.id}`} className="cf-pairing-img-link">
                  <img src={item.imageUrl} alt={item.title} />
                </Link>
                <div className="cf-pairing-details">
                  <span className="cf-pairing-cat">{item.category}</span>
                  <Link to={`/product/${item.id}`} className="cf-pairing-title">
                    {item.title}
                  </Link>
                  <div className="cf-pairing-price-row">
                    <span className="cf-pairing-price">₹{item.price.toLocaleString('en-IN')}</span>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={ShoppingBag}
                      onClick={() => {
                        addToCart(item, 1, 'Standard');
                      }}
                    >
                      Quick Add
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Client Reviews & Community Feedback Section */}
      <ProductReviews
        productId={product.id}
        productTitle={product.title}
        baseRating={product.rating}
        baseReviewCount={product.reviewCount}
        selectedSize={selectedSize}
        onSummaryChange={(summary) => {
          setProduct((prev) =>
            prev
              ? {
                  ...prev,
                  rating: Number(summary?.average_rating ?? prev.rating ?? 0),
                  reviewCount: Number(summary?.total_count ?? prev.reviewCount ?? 0),
                }
              : prev
          );
        }}
      />

      {/* 5. You May Also Like (Related Drops Grid) */}
      <section className="cf-pdp-related-section">
        <div className="cf-section-title-row">
          <div>
            <span className="cf-section-pretitle">The Catalog</span>
            <h2 className="cf-section-headline">You May Also Like</h2>
          </div>
          <Link to="/shop" className="cf-section-view-all">
            Browse All Drops <ArrowRight size={14} />
          </Link>
        </div>

        {!loadingRelated && relatedProducts.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No Related Products Found"
            description="No other products currently share matching tags with this item."
            actionLabel="Browse All Drops"
            onAction={() => navigate('/shop')}
          />
        ) : (
          <div className="cf-products-compact-grid">
            {relatedProducts.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                onQuickAdd={() => {
                  addToCart(item, 1, 'Standard');
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* 6. Full-View Product Image Lightbox Modal */}
      <Modal
        isOpen={fullViewOpen}
        onClose={() => setFullViewOpen(false)}
        title={product.title}
        subtitle={`Image ${activeImgIndex + 1} of ${galleryImages.length}`}
        maxWidth="820px"
      >
        <div className="cf-pdp-fullview-wrap">
          <div className="cf-pdp-fullview-stage">
            <img
              src={galleryImages[activeImgIndex]}
              alt={product.title}
              className="cf-pdp-fullview-img"
            />

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  className="cf-pdp-fullview-nav cf-pdp-fullview-prev"
                  onClick={() =>
                    setActiveImgIndex((prev) =>
                      (prev - 1 + galleryImages.length) % galleryImages.length
                    )
                  }
                  aria-label="Previous image"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  className="cf-pdp-fullview-nav cf-pdp-fullview-next"
                  onClick={() =>
                    setActiveImgIndex((prev) => (prev + 1) % galleryImages.length)
                  }
                  aria-label="Next image"
                >
                  <ChevronRight size={20} />
                </button>
              </>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="cf-pdp-fullview-thumbs">
              {galleryImages.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`cf-pdp-fullview-thumb-btn ${idx === activeImgIndex ? 'is-active' : ''}`}
                  onClick={() => setActiveImgIndex(idx)}
                >
                  <img src={img} alt={`Preview ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
