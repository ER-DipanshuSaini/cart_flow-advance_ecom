import React, { useState, useMemo, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  CreditCard,
  Banknote,
  Wallet,
  ArrowRight,
  MapPin,
  Tag,
  X,
  ShoppingBag,
  Truck,
  Plus,
  Info,
  Check,
  LogIn,
  UserPlus
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useToasts } from '../../hooks/useToasts';
import { STORE_CONFIG } from '../../config/storeConfig';
import { INDIAN_STATES } from '../../data/customerDefaults';
import {
  createAddressApi,
  listAddressesApi,
  mapApiAddress,
} from '../../services/accountsApi';
import { placeOrderApi } from '../../services/ordersApi';
import { Button, Input, Select, Card, ToastContainer, WaveLoader } from '../../components/ui';
import VariantCapsules from '../../components/common/VariantCapsules';
import './StorePages.css';

export default function CheckoutPage() {
  const {
    cartItems,
    cartSubtotal,
    clearCart,
    appliedCoupon,
    couponDiscount,
    applyCoupon,
    removeCoupon,
  } = useCart();
  const { customer } = useAuth();
  const navigate = useNavigate();

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);

  // Selected address ID or 'new'
  const [selectedAddressId, setSelectedAddressId] = useState('new');

  useEffect(() => {
    if (!customer?.id) {
      setSavedAddresses([]);
      setSelectedAddressId('new');
      return;
    }
    let cancelled = false;
    setLoadingAddresses(true);
    listAddressesApi()
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res?.data) ? res.data : [];
        const mapped = rows.map(mapApiAddress).filter(Boolean);
        setSavedAddresses(mapped);
        if (mapped.length > 0) {
          const def = mapped.find((a) => a.isDefault) || mapped[0];
          setSelectedAddressId(def.id);
        } else {
          setSelectedAddressId('new');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSavedAddresses([]);
          setSelectedAddressId('new');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingAddresses(false);
      });
    return () => {
      cancelled = true;
    };
  }, [customer?.id]);

  // Standard New Address Form State
  const [fullName, setFullName] = useState(customer?.name || '');
  const [email, setEmail] = useState(customer?.email || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [addressLine, setAddressLine] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Maharashtra');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('India');

  // Payment Method State ('cod' | 'razorpay' | 'cashfree')
  const [paymentMethod, setPaymentMethod] = useState('cod');

  // Coupon Input
  const [couponInput, setCouponInput] = useState('');

  // Toasts & Loading State
  const { toasts, addToast, removeToast } = useToasts();
  const [loading, setLoading] = useState(false);

  const shippingFee = STORE_CONFIG.SHIPPING_FEE;
  const totalAmount = Math.max(0, cartSubtotal + shippingFee - couponDiscount);

  // Estimated Delivery Date
  const estimatedDeliveryDate = useMemo(() => {
    const date = new Date();
    date.setDate(date.getDate() + STORE_CONFIG.STANDARD_DELIVERY_DAYS);
    return date.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }, []);

  const activeSavedAddress = savedAddresses.find((a) => a.id === selectedAddressId);
  const hasValidDeliveryDestination =
    Boolean(customer?.id) &&
    (Boolean(activeSavedAddress) ||
      (selectedAddressId === 'new' && city.trim().length > 0 && postalCode.trim().length === 6));

  const isNewAddressFormComplete = Boolean(
    fullName.trim() &&
    phone.replace(/\D/g, '').length >= 10 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    addressLine.trim() &&
    city.trim() &&
    stateName.trim() &&
    postalCode.trim().length === 6
  );

  const canPlaceOrder = Boolean(
    customer?.id &&
    !loadingAddresses &&
    (Boolean(activeSavedAddress) || (selectedAddressId === 'new' && isNewAddressFormComplete))
  );

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    const res = applyCoupon(couponInput);
    if (!res.ok) {
      addToast('error', 'Invalid Coupon', res.message);
    } else {
      addToast('success', 'Coupon Applied', `${res.coupon.code} (${res.coupon.label}) applied.`);
      setCouponInput('');
    }
  };

  const validateNewAddressFields = () => {
    if (!fullName.trim()) {
      addToast('error', 'Full Name Required', 'Please enter recipient full name.');
      return false;
    }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
      addToast('error', 'Phone Required', 'Please enter a valid 10-digit mobile number.');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      addToast('error', 'Invalid Email', 'Please enter a valid email address.');
      return false;
    }
    if (!addressLine.trim() || !city.trim() || !stateName.trim() || postalCode.trim().length < 6) {
      addToast('error', 'Address Incomplete', 'Please fill address, city, state, and 6-digit pin code.');
      return false;
    }
    return true;
  };

  const handleSaveNewAddress = async () => {
    if (!validateNewAddressFields()) return;

    if (customer?.id) {
      try {
        const res = await createAddressApi({
          label: 'Home',
          full_name: fullName.trim(),
          phone: phone.trim(),
          line1: addressLine.trim(),
          line2: landmark.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pincode: postalCode.trim(),
          country,
          is_default: savedAddresses.length === 0,
        });
        const created = mapApiAddress(res?.data);
        if (created) {
          setSavedAddresses((prev) => [created, ...prev]);
          setSelectedAddressId(created.id);
        }
        setAddressLine('');
        setLandmark('');
        setCity('');
        setPostalCode('');
        addToast('success', 'Address Saved', 'New delivery address added and selected.');
      } catch (err) {
        addToast('error', 'Save Failed', err?.message || 'Could not save address.');
      }
      return;
    }

    const newAddr = {
      id: `addr-${Date.now()}`,
      label: 'Saved Address',
      name: fullName.trim(),
      phone: phone.trim(),
      address: addressLine.trim(),
      landmark: landmark.trim(),
      city: city.trim(),
      state: stateName.trim(),
      postalCode: postalCode.trim(),
      country,
    };

    setSavedAddresses((prev) => [newAddr, ...prev]);
    setSelectedAddressId(newAddr.id);
    setAddressLine('');
    setLandmark('');
    setCity('');
    setPostalCode('');
    addToast('success', 'Address Saved', 'New delivery address added and selected.');
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();

    if (!customer?.id) {
      addToast('error', 'Sign In Required', 'Please sign in or register to place an order.');
      return;
    }

    if (selectedAddressId === 'new' && !validateNewAddressFields()) {
      return;
    }

    setLoading(true);
    try {
      let resolvedAddressId = activeSavedAddress?.id;
      let resolvedDeliveryAddress = activeSavedAddress
        ? { ...activeSavedAddress, email: customer?.email || email }
        : null;

      if (selectedAddressId === 'new') {
        const addrRes = await createAddressApi({
          label: 'Home',
          full_name: fullName.trim(),
          phone: phone.trim(),
          line1: addressLine.trim(),
          line2: landmark.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pincode: postalCode.trim(),
          country,
          is_default: savedAddresses.length === 0,
        });
        const createdAddr = mapApiAddress(addrRes?.data);
        if (!createdAddr?.id) {
          throw new Error('Could not save delivery address.');
        }
        resolvedAddressId = createdAddr.id;
        resolvedDeliveryAddress = { ...createdAddr, email: customer?.email || email };
        setSavedAddresses((prev) => [createdAddr, ...prev]);
        setSelectedAddressId(createdAddr.id);
      }

      if (!resolvedAddressId) {
        throw new Error('Please select a valid delivery address.');
      }

      const backendPaymentMethod = paymentMethod === 'cod' ? 'COD' : 'Online';
      const backendGateway =
        paymentMethod === 'cod'
          ? 'COD'
          : paymentMethod === 'razorpay'
            ? 'Razorpay'
            : 'Cashfree';
      const res = await placeOrderApi({
        addressId: resolvedAddressId,
        paymentMethod: backendPaymentMethod,
        paymentGateway: backendGateway,
      });
      const order = res?.data || {};
      const orderId = order.order_number || `CF-${order.id}`;
      const paymentRecord = order.payment || {};

      const gatewayMeta = {
        gateway:
          paymentRecord.gateway === 'COD'
            ? 'Cash on Delivery (COD)'
            : paymentRecord.gateway || backendGateway,
        transactionId: paymentRecord.transaction_id || `TXN-${orderId}`,
        method:
          paymentRecord.method_label ||
          (paymentMethod === 'cod' ? 'Cash / UPI at Doorstep' : 'UPI / Card / NetBanking'),
        paymentState:
          paymentRecord.status === 'Captured'
            ? 'Captured'
            : paymentRecord.status || (paymentMethod === 'cod' ? 'Pay on Delivery' : 'Paid'),
        status: 'SUCCESS',
      };

      const orderItems = Array.isArray(order.items) && order.items.length > 0
        ? order.items.map((item) => ({
            id: item.product_id || item.id,
            title: item.product_title,
            variant: [item.size, item.color && item.color !== 'no-color' ? item.color : '']
              .filter(Boolean)
              .join(' • ') || 'Standard',
            price: Number(item.unit_price || 0),
            quantity: Number(item.quantity || 1),
            imageUrl: item.product_image || '/placeholder-product.svg',
          }))
        : cartItems;

      const orderPayload = {
        orderDbId: order.id,
        orderId,
        items: orderItems,
        subtotal: Number(order.subtotal ?? cartSubtotal),
        shippingFee: Number(order.shipping_fee ?? shippingFee),
        taxFee: 0,
        couponDiscount,
        totalAmount: Number(order.total ?? totalAmount),
        paymentMethod,
        gatewayResponse: gatewayMeta,
        deliveryAddress: resolvedDeliveryAddress,
        estimatedDeliveryDate,
        createdAt: order.created_at
          ? new Date(order.created_at).toLocaleString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })
          : new Date().toLocaleString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }),
      };

      try {
        sessionStorage.setItem('cf_last_order', JSON.stringify(orderPayload));
      } catch {
        // ignore storage errors
      }

      await clearCart();
      navigate('/order-confirmation', { state: orderPayload });
    } catch (err) {
      addToast('error', 'Order Failed', err?.message || 'Could not place your order. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="cf-store-container cf-cart-page-wrap">
        <div className="cf-cart-empty-box">
          <div className="cf-cart-empty-icon-ring">
            <ShoppingBag size={28} />
          </div>
          <h2 className="cf-cart-empty-title">Your cart is empty</h2>
          <p className="cf-cart-empty-desc">
            Add garments to your cart before proceeding to checkout.
          </p>
          <Link to="/shop" className="cf-cart-empty-cta">
            <Button variant="primary" size="lg" iconRight={ArrowRight}>
              Explore Collection
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="cf-store-container cf-checkout-page-wrap">
      <ToastContainer toasts={toasts} onClose={removeToast} />

      <div className="cf-shop-breadcrumb">
        <Link to="/">Home</Link>
        <span className="cf-bc-separator">/</span>
        <Link to="/cart">Cart</Link>
        <span className="cf-bc-separator">/</span>
        <span className="cf-bc-current">Checkout</span>
      </div>

      <div className="cf-checkout-header">
        <h1 className="cf-checkout-title">Secure Checkout</h1>
        <p className="cf-checkout-sub">Complete your delivery address and payment method</p>
      </div>

      <form onSubmit={handlePlaceOrder} className="cf-checkout-grid" noValidate>
        {/* Left Column: Delivery Address & Vertical Payment Stack */}
        <div className="cf-checkout-left-col">
          {/* 1. Delivery Address Card */}
          <Card>
            <Card.Header title="1. Delivery Address" subtitle="Choose a saved address or add a new destination" />
            <Card.Body>
              {!customer?.id ? (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    padding: '1.15rem 1.25rem',
                    borderRadius: 'var(--cf-radius-md)',
                    backgroundColor: 'var(--cf-bg-subtle)',
                    border: '1px dashed var(--cf-border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--cf-text-main)', fontSize: '0.9rem', fontWeight: 600 }}>
                    <Info size={17} style={{ flexShrink: 0, color: 'var(--cf-accent-primary)' }} />
                    <span>Sign in or create an account to check saved delivery addresses and place your order.</span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      icon={LogIn}
                      onClick={() => navigate('/login?redirect=/checkout')}
                    >
                      Sign In
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={UserPlus}
                      onClick={() => navigate('/register?redirect=/checkout')}
                    >
                      Create Account
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {loadingAddresses ? (
                    <div className="cf-no-address-notice" style={{ gap: '12px' }}>
                      <WaveLoader size="sm" variant="primary" />
                      <span>Loading your saved delivery addresses...</span>
                    </div>
                  ) : savedAddresses.length === 0 ? (
                    <div className="cf-no-address-notice">
                      <Info size={16} />
                      <span>No saved delivery addresses found. Please enter your delivery details below.</span>
                    </div>
                  ) : (
                    <>
                      {/* Scrollable Saved Addresses List */}
                      <div className="cf-saved-addr-scroll-list">
                        {savedAddresses.map((addr) => (
                          <button
                            key={addr.id}
                            type="button"
                            className={`cf-saved-addr-card ${selectedAddressId === addr.id ? 'is-selected' : ''}`}
                            onClick={() => setSelectedAddressId(addr.id)}
                          >
                            <div className="cf-saved-addr-top">
                              <span className="cf-saved-addr-tag">
                                <MapPin size={12} /> {addr.label}
                              </span>
                              {selectedAddressId === addr.id && (
                                <span className="cf-saved-addr-active">Selected</span>
                              )}
                            </div>
                            <div className="cf-saved-addr-name">
                              {addr.name} • <span>{addr.phone}</span>
                            </div>
                            <div className="cf-saved-addr-line">
                              {addr.address}
                              {addr.landmark ? `, ${addr.landmark}` : ''}, {addr.city}, {addr.state} - {addr.postalCode}
                            </div>
                          </button>
                        ))}
                      </div>

                      {/* Fixed "Add New Address" Bar inside Card */}
                      <button
                        type="button"
                        className={`cf-add-new-addr-fixed-btn ${selectedAddressId === 'new' ? 'is-selected' : ''}`}
                        onClick={() => setSelectedAddressId('new')}
                      >
                        <Plus size={15} />
                        <span>Add New Address</span>
                      </button>
                    </>
                  )}

                  {/* New Address Form */}
                  {selectedAddressId === 'new' && (
                    <div className="cf-checkout-form-grid" style={{ marginTop: '1.15rem' }}>
                      <Input
                        label="Full Name"
                        required
                        placeholder="e.g. Aarav Sharma"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                      <Input
                        label="Mobile Number"
                        type="tel"
                        required
                        placeholder="+91 98765 43210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                      <Input
                        label="Email Address"
                        type="email"
                        required
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        style={{ gridColumn: '1 / -1' }}
                      />
                      <Input
                        label="House / Flat No., Building & Street"
                        required
                        placeholder="Flat 402, Imperial Heights, MG Road..."
                        value={addressLine}
                        onChange={(e) => setAddressLine(e.target.value)}
                        style={{ gridColumn: '1 / -1' }}
                      />
                      <Input
                        label="Landmark (Optional)"
                        placeholder="Near Metro Station / Park"
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        style={{ gridColumn: '1 / -1' }}
                      />
                      <Input
                        label="City"
                        required
                        placeholder="e.g. Mumbai"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      />
                      <Select
                        label="State"
                        required
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        options={INDIAN_STATES.map((st) => ({ label: st, value: st }))}
                      />
                      <Input
                        label="Pin Code"
                        required
                        placeholder="400001"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      />
                      <Input
                        label="Country"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        disabled
                      />

                      <div className="cf-ui-form-group" style={{ alignSelf: 'end' }}>
                        <Button
                          type="button"
                          variant={isNewAddressFormComplete ? 'primary' : 'secondary'}
                          icon={Check}
                          onClick={handleSaveNewAddress}
                          style={{ width: '100%', height: '39px' }}
                        >
                          Save Address
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* 7-Day Estimated Delivery Date Strip */}
                  {hasValidDeliveryDestination && (
                    <div className="cf-delivery-eta-banner">
                      <Truck size={16} />
                      <span>
                        Estimated Delivery by <strong>{estimatedDeliveryDate}</strong> (Standard 7-Day Dispatch)
                      </span>
                    </div>
                  )}
                </>
              )}
            </Card.Body>
          </Card>

          {/* 2. Payment Method Card (Stacked Vertically: COD, Razorpay, Cashfree) */}
          <div style={{ marginTop: '1.5rem' }}>
            <Card>
              <Card.Header title="2. Payment Method" subtitle="Select your preferred payment mode" />
              <Card.Body>
                <div className="cf-payment-vertical-list">
                  {/* COD */}
                  <button
                    type="button"
                    className={`cf-payment-vertical-card ${paymentMethod === 'cod' ? 'is-selected' : ''}`}
                    onClick={() => setPaymentMethod('cod')}
                  >
                    <div className="cf-payment-card-left">
                      <span className={`cf-payment-radio ${paymentMethod === 'cod' ? 'is-checked' : ''}`} />
                      <Banknote size={18} className="cf-payment-icon" />
                      <div className="cf-payment-text-col">
                        <div className="cf-payment-title-line">
                          <strong>Cash on Delivery (COD)</strong>
                          <span className="cf-payment-methods-hint">(Cash / UPI at Doorstep)</span>
                        </div>
                        <span className="cf-payment-cod-amount">
                          Total Pay at COD: <strong>₹{Math.round(totalAmount).toLocaleString('en-IN')}</strong>
                        </span>
                      </div>
                    </div>
                  </button>

                  {/* Razorpay */}
                  <button
                    type="button"
                    className={`cf-payment-vertical-card ${paymentMethod === 'razorpay' ? 'is-selected' : ''}`}
                    onClick={() => setPaymentMethod('razorpay')}
                  >
                    <div className="cf-payment-card-left">
                      <span className={`cf-payment-radio ${paymentMethod === 'razorpay' ? 'is-checked' : ''}`} />
                      <CreditCard size={18} className="cf-payment-icon" />
                      <div className="cf-payment-text-col">
                        <div className="cf-payment-title-line">
                          <strong>Razorpay</strong>
                          <span className="cf-payment-methods-hint">(UPI, Credit/Debit Cards, NetBanking, Wallets)</span>
                        </div>
                      </div>
                    </div>
                  </button>

                  {/* Cashfree */}
                  <button
                    type="button"
                    className={`cf-payment-vertical-card ${paymentMethod === 'cashfree' ? 'is-selected' : ''}`}
                    onClick={() => setPaymentMethod('cashfree')}
                  >
                    <div className="cf-payment-card-left">
                      <span className={`cf-payment-radio ${paymentMethod === 'cashfree' ? 'is-checked' : ''}`} />
                      <Wallet size={18} className="cf-payment-icon" />
                      <div className="cf-payment-text-col">
                        <div className="cf-payment-title-line">
                          <strong>Cashfree</strong>
                          <span className="cf-payment-methods-hint">(UPI, Cards, NetBanking, Pay Later)</span>
                        </div>
                      </div>
                    </div>
                  </button>
                </div>
              </Card.Body>
            </Card>
          </div>
        </div>

        {/* Right Column: Sticky Order Overview */}
        <div className="cf-checkout-right-col">
          <Card>
            <Card.Header title="Order Overview" subtitle={`${cartItems.length} item(s) in your order`} />
            <Card.Body>
              <div className="cf-checkout-items-preview">
                {cartItems.map((item) => (
                  <div
                    key={`${item.id}-${item.variant}`}
                    className="cf-checkout-item-row"
                    onClick={() => navigate(`/product/${item.id}`)}
                    style={{ cursor: 'pointer' }}
                  >
                    <img src={item.imageUrl} alt={item.title} className="cf-chk-thumb" />
                    <div className="cf-chk-info">
                      <span className="cf-chk-title">{item.title}</span>
                      <VariantCapsules variant={item.variant} qty={item.quantity} />
                    </div>
                    <div className="cf-chk-price-col">
                      <div className="cf-chk-price-top">
                        {item.originalPrice && item.originalPrice > item.price && (
                          <>
                            <span className="cf-chk-off">
                              {Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)}% OFF
                            </span>
                            <span className="cf-chk-mrp">
                              ₹{Math.round(item.originalPrice * item.quantity).toLocaleString('en-IN')}
                            </span>
                          </>
                        )}
                        <span className="cf-chk-price">
                          ₹{Math.round(item.price * item.quantity).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <span className="cf-chk-unit-calc">
                        ₹{Math.round(item.price).toLocaleString('en-IN')} × {item.quantity}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="cf-pdp-divider" />

              {/* Apply Coupon */}
              <div style={{ marginBottom: '0.85rem' }}>
                {appliedCoupon ? (
                  <div className="cf-checkout-coupon-pill">
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Tag size={14} /> {appliedCoupon.code} ({appliedCoupon.label})
                    </span>
                    <button type="button" onClick={removeCoupon} title="Remove coupon">
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: '8px', opacity: 0.65 }}>
                    <input
                      type="text"
                      value={couponInput}
                      disabled
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Coupon code (coming soon)"
                      className="cf-checkout-coupon-input"
                      style={{ cursor: 'not-allowed' }}
                    />
                    <Button type="button" variant="secondary" size="sm" disabled onClick={handleApplyCoupon}>
                      Apply
                    </Button>
                  </div>
                )}
              </div>

              <div className="cf-summary-rows">
                <div className="cf-summary-row">
                  <span>Subtotal</span>
                  <span>₹{Math.round(cartSubtotal).toLocaleString('en-IN')}</span>
                </div>
                <div className={`cf-summary-row ${couponDiscount > 0 ? 'is-discount' : ''}`}>
                  <span>Discount</span>
                  <span>
                    {couponDiscount > 0
                      ? `-₹${Math.round(couponDiscount).toLocaleString('en-IN')}`
                      : '₹0'}
                  </span>
                </div>
                <div className="cf-summary-row">
                  <span>Shipping</span>
                  <span>
                    {shippingFee === 0 ? (
                      <strong style={{ color: 'var(--cf-accent-primary)' }}>FREE</strong>
                    ) : (
                      `₹${Math.round(shippingFee).toLocaleString('en-IN')}`
                    )}
                  </span>
                </div>
                <div className="cf-summary-divider" />
                <div className="cf-summary-row is-total">
                  <span>Total Amount</span>
                  <span className="cf-summary-total-val">₹{Math.round(totalAmount).toLocaleString('en-IN')}</span>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={loading}
                disabled={!canPlaceOrder}
                iconRight={ArrowRight}
                style={{ width: '100%', marginTop: '1.25rem' }}
              >
                {paymentMethod === 'cod'
                  ? `Place COD Order • ₹${Math.round(totalAmount).toLocaleString('en-IN')}`
                  : `Pay ₹${Math.round(totalAmount).toLocaleString('en-IN')} via ${paymentMethod === 'razorpay' ? 'Razorpay' : 'Cashfree'}`}
              </Button>
              {!canPlaceOrder && (
                <p
                  style={{
                    margin: '0.6rem 0 0',
                    fontSize: '0.76rem',
                    color: 'var(--cf-text-dim)',
                    textAlign: 'center',
                  }}
                >
                  {!customer?.id
                    ? 'Sign in or create an account and select a delivery address to place your order.'
                    : 'Select a saved address or complete the delivery address form to continue.'}
                </p>
              )}

              <div className="cf-summary-guarantee" style={{ marginTop: '1rem' }}>
                <ShieldCheck size={14} className="cf-guarantee-icon" />
                <span>Encrypted 256-Bit SSL Checkout</span>
              </div>
            </Card.Body>
          </Card>
        </div>
      </form>
    </div>
  );
}
