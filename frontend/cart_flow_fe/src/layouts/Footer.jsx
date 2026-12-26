import React from 'react';
import { Link } from 'react-router-dom';
import { Truck, RotateCcw, ShieldCheck, Headphones, Lock } from 'lucide-react';
import { STORE_CONFIG } from '../config/storeConfig';
import './Storefront.css';

export function Footer() {
  const shippingLabel =
    STORE_CONFIG.SHIPPING_FEE === 0 ? 'Free Express Shipping' : `₹${STORE_CONFIG.SHIPPING_FEE} Express Shipping`;

  return (
    <footer className="cf-store-footer">
      {/* Storefront Service Pillars */}
      <div className="cf-footer-perks-strip">
        <div className="cf-store-container cf-perks-row">
          <div className="cf-perk-block">
            <Truck size={22} className="cf-perk-icon" />
            <div>
              <span className="cf-perk-heading">{shippingLabel}</span>
              <span className="cf-perk-sub">Estimated delivery within {STORE_CONFIG.STANDARD_DELIVERY_DAYS} days</span>
            </div>
          </div>
          <div className="cf-perk-block">
            <RotateCcw size={22} className="cf-perk-icon" />
            <div>
              <span className="cf-perk-heading">Easy Returns &amp; Exchanges</span>
              <span className="cf-perk-sub">Hassle-free doorstep pickup on eligible orders</span>
            </div>
          </div>
          <div className="cf-perk-block">
            <ShieldCheck size={22} className="cf-perk-icon" />
            <div>
              <span className="cf-perk-heading">100% Quality Assured</span>
              <span className="cf-perk-sub">Verified stock &amp; secure online/COD checkout</span>
            </div>
          </div>
          <div className="cf-perk-block">
            <Headphones size={22} className="cf-perk-icon" />
            <div>
              <span className="cf-perk-heading">Order Support &amp; Tracking</span>
              <span className="cf-perk-sub">Raise tickets &amp; track live fulfillment updates</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Content Grid */}
      <div className="cf-store-container cf-footer-content-grid">
        {/* Col 1: Brand Summary */}
        <div className="cf-footer-brand-col">
          <Link to="/" className="cf-footer-brand-title">
            CART<span>FLOW</span>
          </Link>
          <p className="cf-footer-brand-desc">
            Modern apparel storefront with real-time inventory, fast checkout, live order tracking, and dedicated customer support.
          </p>
          <div className="cf-footer-concierge-hint">
            <span>Support:</span> <strong>support@cartflow.com</strong>
          </div>
        </div>

        {/* Col 2: Shop */}
        <div className="cf-footer-links-col">
          <h5>Shop</h5>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/shop">All Products</Link></li>
            <li><Link to="/catalog">Browse Catalogs</Link></li>
            <li><Link to="/cart">Shopping Bag</Link></li>
          </ul>
        </div>

        {/* Col 3: My Account */}
        <div className="cf-footer-links-col">
          <h5>My Account</h5>
          <ul>
            <li><Link to="/account?tab=orders">My Orders &amp; Tracking</Link></li>
            <li><Link to="/account?tab=wishlist">Wishlist</Link></li>
            <li><Link to="/account?tab=addresses">Saved Addresses</Link></li>
            <li><Link to="/account?tab=tickets">Raised Tickets</Link></li>
          </ul>
        </div>

        {/* Col 4: Account Access */}
        <div className="cf-footer-links-col">
          <h5>Customer Care</h5>
          <ul>
            <li><Link to="/account?tab=profile">Profile Details</Link></li>
            <li><Link to="/account?tab=security">Account Security</Link></li>
            <li><Link to="/checkout">Checkout</Link></li>
            <li><Link to="/login">Sign In / Register</Link></li>
          </ul>
        </div>
      </div>

      {/* Payment & Security Trust Strip */}
      <div className="cf-store-container cf-footer-trust-strip">
        <div className="cf-trust-left">
          <Lock size={13} />
          <span>256-Bit SSL Secure Checkout • 100% Genuine Products</span>
        </div>
        <div className="cf-trust-badges">
          <span className="cf-payment-pill">UPI</span>
          <span className="cf-payment-pill">RUPAY</span>
          <span className="cf-payment-pill">VISA</span>
          <span className="cf-payment-pill">MASTERCARD</span>
          <span className="cf-payment-pill">NETBANKING</span>
          <span className="cf-payment-pill">COD</span>
        </div>
      </div>

      {/* Footer Bottom Bar */}
      <div className="cf-store-container cf-footer-bottom-bar">
        <span>© {new Date().getFullYear()} CARTFLOW. All rights reserved.</span>
        <span className="cf-footer-mantra">Quality Apparel • Seamless Checkout • Live Tracking</span>
      </div>
    </footer>
  );
}
