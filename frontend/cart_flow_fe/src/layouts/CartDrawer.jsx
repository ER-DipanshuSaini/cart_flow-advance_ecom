import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { Drawer, CartItem, Button, Badge } from '../components/ui';
import { ShoppingBag, ArrowRight } from 'lucide-react';

export function CartDrawer() {
  const {
    cartItems,
    isCartOpen,
    closeCart,
    updateQuantity,
    removeFromCart,
    cartSubtotal,
    cartCount,
    couponDiscount,
  } = useCart();
  const navigate = useNavigate();

  const finalTotal = Math.max(0, cartSubtotal - couponDiscount);

  const handleCheckout = () => {
    closeCart();
    navigate('/checkout');
  };

  const handleViewCart = () => {
    closeCart();
    navigate('/cart');
  };

  return (
    <Drawer
      isOpen={isCartOpen}
      onClose={closeCart}
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShoppingBag size={18} />
          <span>Shopping Cart</span>
          {cartCount > 0 && <Badge variant="completed" size="sm">{cartCount}</Badge>}
        </div>
      }
      subtitle={cartCount === 0 ? 'Your bag is empty' : `${cartCount} items ready for checkout`}
      footer={
        cartCount > 0 && (
          <>
            {/* Coupon Section (Visible but Disabled for Future Coupon Support) */}
            <div style={{ marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid var(--cf-border-subtle)' }}>
              <div style={{ display: 'flex', gap: '8px', opacity: 0.6 }} title="Coupons coming soon">
                <input
                  type="text"
                  disabled
                  value=""
                  placeholder="Promo / Coupon code (Disabled)"
                  style={{
                    flex: 1,
                    height: '36px',
                    padding: '0 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--cf-border-subtle)',
                    backgroundColor: 'var(--cf-bg-input)',
                    color: 'var(--cf-text-muted)',
                    fontSize: '0.82rem',
                    cursor: 'not-allowed',
                  }}
                />
                <Button type="button" variant="secondary" size="sm" disabled>
                  Apply
                </Button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', marginBottom: '4px' }}>
              <span style={{ color: 'var(--cf-text-muted)' }}>Subtotal:</span>
              <span style={{ color: 'var(--cf-text-main)', fontWeight: 600 }}>
                ₹{Math.round(cartSubtotal).toLocaleString('en-IN')}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', marginBottom: '8px' }}>
              <span style={{ color: 'var(--cf-text-muted)' }}>Discount:</span>
              <span style={{ color: couponDiscount > 0 ? '#059669' : 'var(--cf-text-muted)', fontWeight: 600 }}>
                {couponDiscount > 0 ? `-₹${Math.round(couponDiscount).toLocaleString('en-IN')}` : '₹0'}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem', marginBottom: '10px', paddingTop: '6px', borderTop: '1px solid var(--cf-border-subtle)' }}>
              <span style={{ color: 'var(--cf-text-muted)' }}>Estimated Total:</span>
              <span style={{ color: 'var(--cf-accent-primary)', fontSize: '1.2rem', fontWeight: '700' }}>
                ₹{Math.round(finalTotal).toLocaleString('en-IN')}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <Button
                variant="primary"
                size="lg"
                iconRight={ArrowRight}
                onClick={handleCheckout}
              >
                Proceed to Checkout
              </Button>
              <Button
                variant="outline"
                size="md"
                onClick={handleViewCart}
              >
                View Full Cart
              </Button>
            </div>
          </>
        )
      }
    >
      {cartItems.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--cf-text-muted)' }}>
          <ShoppingBag size={48} style={{ opacity: 0.3, margin: '0 auto 1rem' }} />
          <h4 style={{ color: 'var(--cf-text-main)', marginBottom: '6px' }}>Your Cart is Empty</h4>
          <p style={{ fontSize: '0.85rem', marginBottom: '1.5rem' }}>Discover our latest capsule collections and add your favorite pieces.</p>
          <Button variant="primary" onClick={() => { closeCart(); navigate('/shop'); }}>
            Explore Shop
          </Button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {cartItems.map((item) => (
            <CartItem
              key={`${item.id}-${item.variant}`}
              id={item.id}
              title={item.title}
              variant={item.variant}
              price={item.price}
              originalPrice={item.originalPrice}
              stockQty={item.stockQty}
              quantity={item.quantity}
              imageUrl={item.imageUrl}
              onQuantityChange={updateQuantity}
              onRemove={removeFromCart}
            />
          ))}
        </div>
      )}
    </Drawer>
  );
}
