import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Heart, Star, Check } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { toggleWishlistApi } from '../../../services/catalogApi';
import './ProductCard.css';

const FALLBACK_IMG = '/placeholder-product.svg';

/**
 * Standard Reusable Product Card Component
 * Shared across Home, Shop, and Related Product sections
 */
export default function ProductCard({
  product,
  onQuickAdd,
  onToggleWishlist,
  isAdded = false,
  isWishlisted: isWishlistedProp,
  className = '',
}) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [localWishlisted, setLocalWishlisted] = useState(Boolean(product?.isWishlisted));
  const [togglingWishlist, setTogglingWishlist] = useState(false);

  if (!product) return null;

  const isWishlisted =
    isWishlistedProp !== undefined ? isWishlistedProp : localWishlisted;

  const discountPct =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : null;

  const handleWishlistClick = async (e) => {
    e.stopPropagation();
    if (onToggleWishlist) {
      onToggleWishlist(product);
      return;
    }
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (togglingWishlist) return;
    setTogglingWishlist(true);
    try {
      const res = await toggleWishlistApi(product.id);
      const next = res?.data?.wishlisted ?? !isWishlisted;
      setLocalWishlisted(Boolean(next));
    } catch {
      // ignore toggle errors on quick card icon
    } finally {
      setTogglingWishlist(false);
    }
  };

  return (
    <div
      className={`cf-product-card-root ${className}`}
      onClick={() => navigate(`/product/${product.id}`)}
    >
      {/* 1. Media Image Container */}
      <div className="cf-product-card-media">
        {/* Badges Row (Top-Left) */}
        <div className="cf-product-card-badges">
          {product.badge && (
            <span
              className={`cf-card-badge-pill ${
                product.badge.toLowerCase().includes('money')
                  ? 'is-oldmoney'
                  : product.badge.toLowerCase().includes('viral')
                  ? 'is-viral'
                  : ''
              }`}
            >
              {product.badge}
            </span>
          )}
          {discountPct && (
            <span className="cf-card-badge-pill is-discount">-{discountPct}%</span>
          )}
        </div>

        {/* Top-Right Vertical Hover Actions: Wishlist + Add to Cart */}
        <div
          className="cf-product-card-top-actions"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className={`cf-card-icon-btn ${isWishlisted ? 'is-wishlisted' : ''}`}
            onClick={handleWishlistClick}
            title={isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
            aria-label={isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
          >
            <Heart
              size={15}
              fill={isWishlisted ? 'currentColor' : 'none'}
            />
          </button>

          <button
            type="button"
            className={`cf-card-icon-btn ${isAdded ? 'is-added' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onQuickAdd && onQuickAdd(product);
            }}
            title={isAdded ? 'Added to Bag' : 'Add to Cart'}
            aria-label={isAdded ? 'Added to Bag' : 'Add to Cart'}
          >
            {isAdded ? <Check size={15} /> : <ShoppingBag size={15} />}
          </button>
        </div>

        {/* Product Cover Image */}
        <Link to={`/product/${product.id}`} className="cf-product-card-img-link">
          <img
            src={product.imageUrl}
            alt={product.title}
            className="cf-product-card-cover-img"
            loading="lazy"
            onError={(e) => {
              e.currentTarget.src = FALLBACK_IMG;
            }}
          />
        </Link>
      </div>

      {/* 2. Product Details */}
      <div className="cf-product-card-details">
        <div className="cf-product-card-meta">
          <span className="cf-product-card-cat">{product.category}</span>
          <div className="cf-product-card-rating">
            <Star size={11} fill="var(--cf-accent-warning)" color="var(--cf-accent-warning)" />
            <span>{product.rating}</span>
            {product.reviewCount ? (
              <span className="cf-product-card-review-count">({product.reviewCount})</span>
            ) : null}
          </div>
        </div>

        <h3 className="cf-product-card-title">
          <Link to={`/product/${product.id}`}>{product.title}</Link>
        </h3>

        {/* Available Sizes (below title, above colors) */}
        {product.sizes && product.sizes.length > 0 && (
          <div className="cf-product-card-sizes-row">
            {product.sizes.map((sz) => (
              <span key={sz} className="cf-product-size-chip">
                {sz}
              </span>
            ))}
          </div>
        )}

        {/* Color Palette Dots */}
        {product.colors && product.colors.length > 0 && (
          <div className="cf-product-card-colors">
            {product.colors.map((c, idx) => (
              <span
                key={idx}
                className="cf-product-color-dot"
                style={{ backgroundColor: c }}
                title={`Color variant ${idx + 1}`}
              />
            ))}
            <span className="cf-product-color-label">+{product.colors.length} shades</span>
          </div>
        )}

        {/* Indian Rupee Pricing */}
        <div className="cf-product-card-pricing">
          <span className="cf-product-price-current">
            ₹{product.price.toLocaleString('en-IN')}
          </span>
          {product.originalPrice && (
            <span className="cf-product-price-original">
              ₹{product.originalPrice.toLocaleString('en-IN')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
