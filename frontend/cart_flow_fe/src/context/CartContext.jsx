import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { STORE_CONFIG } from '../config/storeConfig';
import { useAuth } from './AuthContext';
import {
  addCartItemApi,
  clearCartApi,
  getCartApi,
  mapCartItem,
  removeCartItemApi,
  syncCartApi,
  updateCartItemApi,
} from '../services/cartApi';

const CartContext = createContext(null);

function readGuestCart() {
  try {
    const saved = localStorage.getItem('cf_cart');
    const parsed = saved ? JSON.parse(saved) : [];
    if (!Array.isArray(parsed)) return [];
    // Filter out any legacy fake mock items without a real variantId
    return parsed.filter((item) => Boolean(item?.id));
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const { customer } = useAuth();
  const [cartItems, setCartItems] = useState(() => readGuestCart());
  const [loadingCart, setLoadingCart] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [appliedCoupon, setAppliedCoupon] = useState(() => {
    try {
      const saved = localStorage.getItem('cf_coupon');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const applyServerCart = useCallback((payload) => {
    const rows = Array.isArray(payload?.items) ? payload.items : [];
    setCartItems(rows.map(mapCartItem).filter(Boolean));
  }, []);

  // Load & sync cart with backend when customer signs in
  useEffect(() => {
    if (!customer?.id) {
      setCartItems(readGuestCart());
      return;
    }

    let cancelled = false;
    setLoadingCart(true);

    const guestItems = readGuestCart().filter((item) => Number(item?.variantId) > 0);
    const requestPromise =
      guestItems.length > 0
        ? syncCartApi(
            guestItems.map((item) => ({
              variant_id: Number(item.variantId),
              quantity: Math.max(1, Number(item.quantity) || 1),
            }))
          ).then((res) => {
            try {
              localStorage.removeItem('cf_cart');
            } catch {
              // ignore storage errors
            }
            return res;
          })
        : getCartApi();

    requestPromise
      .then((res) => {
        if (!cancelled) applyServerCart(res?.data);
      })
      .catch(() => {
        if (!cancelled) setCartItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingCart(false);
      });

    return () => {
      cancelled = true;
    };
  }, [customer?.id, applyServerCart]);

  // Persist guest cart only when unauthenticated
  useEffect(() => {
    if (customer?.id) return;
    try {
      localStorage.setItem('cf_cart', JSON.stringify(cartItems));
    } catch {
      // storage disabled
    }
  }, [cartItems, customer?.id]);

  useEffect(() => {
    try {
      if (appliedCoupon) {
        localStorage.setItem('cf_coupon', JSON.stringify(appliedCoupon));
      } else {
        localStorage.removeItem('cf_coupon');
      }
    } catch {
      // storage disabled
    }
  }, [appliedCoupon]);

  const addToCart = async (
    product,
    quantity = 1,
    variant = 'Standard',
    explicitVariantId = null
  ) => {
    if (!product?.id) return;
    const resolvedVariantObj =
      (explicitVariantId && product.variants?.find((v) => v.id === explicitVariantId)) ||
      product.variants?.find((v) => v.inStock) ||
      product.variants?.[0] ||
      null;
    const resolvedVariantId = explicitVariantId || product.variantId || resolvedVariantObj?.id || null;
    const stockQty =
      typeof resolvedVariantObj?.qty === 'number'
        ? resolvedVariantObj.qty
        : typeof product.stockQty === 'number'
          ? product.stockQty
          : undefined;
    const maxCap =
      typeof stockQty === 'number' && stockQty > 0
        ? Math.min(STORE_CONFIG.MAX_CART_ITEM_QTY, stockQty)
        : STORE_CONFIG.MAX_CART_ITEM_QTY;

    if (customer?.id && resolvedVariantId) {
      try {
        const res = await addCartItemApi(resolvedVariantId, quantity);
        applyServerCart(res?.data);
        setIsCartOpen(true);
        return;
      } catch {
        // fallback if stock/API rejects
        return;
      }
    }

    setCartItems((prev) => {
      const existing = prev.find(
        (item) =>
          item.id === product.id &&
          (resolvedVariantId
            ? item.variantId === resolvedVariantId
            : item.variant === variant)
      );
      if (existing) {
        return prev.map((item) =>
          item === existing
            ? { ...item, stockQty: stockQty ?? item.stockQty, quantity: Math.min(maxCap, item.quantity + quantity) }
            : item
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          variantId: resolvedVariantId,
          title: product.title,
          variant: variant || product.category || 'Standard',
          price: product.price,
          originalPrice: product.originalPrice,
          stockQty,
          quantity: Math.min(maxCap, Math.max(1, quantity)),
          imageUrl: product.imageUrl,
        },
      ];
    });
    setIsCartOpen(true);
  };

  const findTargetItem = (id, variant) =>
    cartItems.find(
      (item) =>
        item.id === id && (variant === undefined || item.variant === variant)
    );

  const removeFromCart = async (id, variant) => {
    const target = findTargetItem(id, variant);
    if (customer?.id && target?.cartItemId) {
      try {
        const res = await removeCartItemApi(target.cartItemId);
        applyServerCart(res?.data);
        return;
      } catch {
        return;
      }
    }

    setCartItems((prev) =>
      prev.filter((item) =>
        variant !== undefined
          ? !(item.id === id && item.variant === variant)
          : item.id !== id
      )
    );
  };

  const updateQuantity = async (id, quantity, variant) => {
    if (quantity <= 0) {
      await removeFromCart(id, variant);
      return;
    }
    const target = findTargetItem(id, variant);
    const targetMaxCap =
      typeof target?.stockQty === 'number' && target.stockQty > 0
        ? Math.min(STORE_CONFIG.MAX_CART_ITEM_QTY, target.stockQty)
        : STORE_CONFIG.MAX_CART_ITEM_QTY;
    const clampedQty = Math.min(targetMaxCap, quantity);

    if (customer?.id && target?.cartItemId) {
      try {
        const res = await updateCartItemApi(target.cartItemId, clampedQty);
        applyServerCart(res?.data);
        return;
      } catch {
        return;
      }
    }

    setCartItems((prev) =>
      prev.map((item) =>
        item.id === id && (variant === undefined || item.variant === variant)
          ? { ...item, quantity: clampedQty }
          : item
      )
    );
  };

  const clearCart = async () => {
    if (customer?.id) {
      try {
        const res = await clearCartApi();
        applyServerCart(res?.data);
      } catch {
        setCartItems([]);
      }
    } else {
      setCartItems([]);
    }
    setAppliedCoupon(null);
  };

  const applyCoupon = (rawCode) => {
    const code = (rawCode || '').trim().toUpperCase();
    if (!code) return { ok: false, message: 'Please enter a coupon code.' };

    const COUPONS = {
      CARTFLOW10: { code: 'CARTFLOW10', type: 'percent', value: 10, label: '10% Off' },
      VIP20: { code: 'VIP20', type: 'percent', value: 20, label: '20% VIP Off' },
      WELCOME500: { code: 'WELCOME500', type: 'flat', value: 500, label: '₹500 Off' },
    };

    const found = COUPONS[code];
    if (!found) {
      return { ok: false, message: 'Invalid coupon. Try CARTFLOW10, VIP20, or WELCOME500.' };
    }
    setAppliedCoupon(found);
    return { ok: true, coupon: found };
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
  };

  const openCart = () => setIsCartOpen(true);
  const closeCart = () => setIsCartOpen(false);
  const toggleCart = () => setIsCartOpen((prev) => !prev);

  const cartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);

  const couponDiscount = appliedCoupon
    ? appliedCoupon.type === 'percent'
      ? Math.round((cartSubtotal * appliedCoupon.value) / 100)
      : Math.min(cartSubtotal, appliedCoupon.value)
    : 0;

  return (
    <CartContext.Provider
      value={{
        cartItems,
        loadingCart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        isCartOpen,
        openCart,
        closeCart,
        toggleCart,
        cartCount,
        cartSubtotal,
        appliedCoupon,
        couponDiscount,
        applyCoupon,
        removeCoupon,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
