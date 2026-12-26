import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2 } from 'lucide-react';
import VariantCapsules from '../../common/VariantCapsules';
import './Cart.css';

/**
 * Reusable Cart Item Component
 */
export default function CartItem({
  id,
  title,
  variant,
  price,
  originalPrice,
  quantity = 1,
  imageUrl,
  onQuantityChange,
  onRemove,
  className = '',
}) {
  const navigate = useNavigate();

  return (
    <div className={`cf-ui-cart-item ${className}`}>
      {/* Thumbnail */}
      <div
        className="cf-cart-item-img-wrap"
        onClick={() => navigate(`/product/${id}`)}
        style={{ cursor: 'pointer' }}
      >
        <img src={imageUrl} alt={title} className="cf-cart-item-img" />
      </div>

      {/* Info */}
      <div className="cf-cart-item-info">
        <div className="cf-cart-item-top">
          <h4
            className="cf-cart-item-title"
            onClick={() => navigate(`/product/${id}`)}
            style={{ cursor: 'pointer' }}
          >
            {title}
          </h4>
          <button
            type="button"
            className="cf-cart-item-remove"
            onClick={() => onRemove && onRemove(id, variant)}
            title="Remove item"
          >
            <Trash2 size={15} />
          </button>
        </div>

        {variant && (
          <div className="cf-cart-item-variant">
            <VariantCapsules variant={variant} />
          </div>
        )}

        <div className="cf-cart-item-bottom">
          {/* Quantity Controls */}
          <div className="cf-cart-qty-ctrl">
            <button
              type="button"
              className="cf-qty-btn"
              disabled={quantity <= 1}
              onClick={() => onQuantityChange && onQuantityChange(id, quantity - 1, variant)}
            >
              <Minus size={13} />
            </button>
            <span className="cf-qty-display">{quantity}</span>
            <button
              type="button"
              className="cf-qty-btn"
              onClick={() => onQuantityChange && onQuantityChange(id, quantity + 1, variant)}
            >
              <Plus size={13} />
            </button>
          </div>

          {/* Item Total Price + MRP + % OFF + Unit × Qty */}
          <div className="cf-cart-item-price-col">
            <div className="cf-cart-item-price-top">
              {originalPrice && originalPrice > price && (
                <>
                  <span className="cf-cart-item-off">
                    {Math.round(((originalPrice - price) / originalPrice) * 100)}% OFF
                  </span>
                  <span className="cf-cart-item-mrp">
                    ₹{Math.round(originalPrice * quantity).toLocaleString('en-IN')}
                  </span>
                </>
              )}
              <div className="cf-cart-item-price">
                ₹{Math.round(price * quantity).toLocaleString('en-IN')}
              </div>
            </div>
            <span className="cf-cart-item-unit-calc">
              ₹{Math.round(price).toLocaleString('en-IN')} × {quantity}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
