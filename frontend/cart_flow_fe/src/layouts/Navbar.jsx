import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  User,
  ShoppingBag,
  Menu,
  X,
  ArrowRight,
  ChevronDown,
  LogOut,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { STORE_CONFIG } from '../config/storeConfig';
import { ThemeToggle } from '../components/ui';
import './Storefront.css';

export function Navbar() {
  const { cartCount, openCart } = useCart();
  const { user, isAuthenticated, logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const userTimerRef = useRef(null);

  const [showAnnouncement, setShowAnnouncement] = useState(() => {
    try {
      return sessionStorage.getItem('cf_announcement_closed') !== 'true';
    } catch {
      return true;
    }
  });

  const navigate = useNavigate();

  const handleDismissAnnouncement = () => {
    setShowAnnouncement(false);
    try {
      sessionStorage.setItem('cf_announcement_closed', 'true');
    } catch {
      // storage disabled
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/shop?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleUserEnter = () => {
    if (userTimerRef.current) clearTimeout(userTimerRef.current);
    setUserDropdownOpen(true);
  };

  const handleUserLeave = () => {
    userTimerRef.current = setTimeout(() => {
      setUserDropdownOpen(false);
    }, 160);
  };

  const firstName = user?.name ? user.name.split(' ')[0] : 'Member';
  const avatarLetter = user?.avatar || (user?.name ? user.name.charAt(0) : 'U');
  const shippingText =
    STORE_CONFIG.SHIPPING_FEE === 0
      ? 'Free Express Shipping on all orders'
      : `Flat ₹${STORE_CONFIG.SHIPPING_FEE} Express Shipping across India`;

  return (
    <header className="cf-store-header">
      {/* 1. Dismissable Announcement Bar */}
      {showAnnouncement && (
        <div className="cf-announcement-strip">
          <div className="cf-announcement-inner">
            <span>
              {shippingText} &nbsp;•&nbsp; Delivered in {STORE_CONFIG.STANDARD_DELIVERY_DAYS} days &nbsp;•&nbsp; Cash on Delivery &amp; Online Payments
            </span>
            <button
              type="button"
              className="cf-announcement-close-btn"
              onClick={handleDismissAnnouncement}
              title="Dismiss announcement"
              aria-label="Dismiss banner"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* 2. Main Navigation Bar */}
      <nav className="cf-store-navbar">
        <div className="cf-nav-container">
          {/* Mobile Menu Button */}
          <button
            type="button"
            className="cf-mobile-menu-btn"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          {/* Brand Logo */}
          <Link to="/" className="cf-store-logo">
            CART<span>FLOW</span>
          </Link>

          {/* Desktop Navigation Links */}
          <div className="cf-desktop-nav">
            <Link to="/" className="cf-nav-link">Home</Link>
            <Link to="/shop" className="cf-nav-link">Shop</Link>
            <Link to="/catalog" className="cf-nav-link">Catalogs</Link>
          </div>

          {/* Search Bar */}
          <form className="cf-nav-search-form" onSubmit={handleSearchSubmit}>
            <Search size={15} className="cf-search-input-icon" />
            <input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="cf-nav-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                className="cf-search-clear-btn"
                onClick={() => setSearchQuery('')}
                title="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </form>

          {/* Right Action Group: Theme Toggle, User Name Chip, Cart */}
          <div className="cf-nav-actions-group">
            <ThemeToggle />

            {isAuthenticated ? (
              <div
                className="cf-nav-user-dropdown-wrap"
                onMouseEnter={handleUserEnter}
                onMouseLeave={handleUserLeave}
              >
                <Link to="/account" className="cf-nav-user-chip" title="View Account">
                  <span className="cf-user-avatar-badge">
                    {user?.profilePic ? (
                      <img
                        src={user.profilePic}
                        alt={user?.name || 'User'}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                      />
                    ) : (
                      avatarLetter
                    )}
                  </span>
                  <span className="cf-user-name-text">Hi, {firstName}</span>
                  <ChevronDown size={13} className={`cf-user-chevron ${userDropdownOpen ? 'is-flipped' : ''}`} />
                </Link>

                {userDropdownOpen && (
                  <div className="cf-user-editorial-dropdown">
                    <div className="cf-mega-col-heading cf-user-dd-heading">
                      <span>{user?.name || 'Account'}</span>
                    </div>

                    <ul className="cf-mega-links cf-user-dd-links">
                      <li>
                        <Link to="/account?tab=profile" onClick={() => setUserDropdownOpen(false)}>
                          My Account &amp; Profile
                        </Link>
                      </li>
                      <li>
                        <Link to="/account?tab=orders" onClick={() => setUserDropdownOpen(false)}>
                          Orders &amp; Tracking
                        </Link>
                      </li>
                      <li>
                        <Link to="/account?tab=wishlist" onClick={() => setUserDropdownOpen(false)}>
                          Wishlist
                        </Link>
                      </li>
                      <li>
                        <Link to="/account?tab=addresses" onClick={() => setUserDropdownOpen(false)}>
                          Saved Addresses
                        </Link>
                      </li>
                      <li>
                        <Link to="/account?tab=tickets" onClick={() => setUserDropdownOpen(false)}>
                          Support Tickets
                        </Link>
                      </li>
                      <li className="cf-user-dd-divider" />
                      <li>
                        <button
                          type="button"
                          className="cf-user-dd-signout"
                          onClick={() => {
                            logout();
                            setUserDropdownOpen(false);
                          }}
                        >
                          <LogOut size={13} />
                          <span>Sign Out</span>
                        </button>
                      </li>
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className="cf-nav-signin-chip" title="Sign In">
                <User size={15} />
                <span>Sign In</span>
              </Link>
            )}

            <button
              type="button"
              className="cf-nav-cart-btn"
              onClick={openCart}
              title="Open Shopping Bag"
            >
              <ShoppingBag size={19} />
              {cartCount > 0 && <span className="cf-cart-pill">{cartCount}</span>}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="cf-mobile-dropdown">
            <form
              className="cf-mobile-search-form"
              onSubmit={(e) => {
                handleSearchSubmit(e);
                setMobileMenuOpen(false);
              }}
            >
              <Search size={15} className="cf-search-input-icon" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                className="cf-nav-search-input"
              />
            </form>

            <Link to="/" onClick={() => setMobileMenuOpen(false)}>Home</Link>
            <Link to="/shop" onClick={() => setMobileMenuOpen(false)}>Shop</Link>
            <Link to="/catalog" onClick={() => setMobileMenuOpen(false)}>Catalogs</Link>
            <div className="cf-mobile-divider" />
            <Link to="/cart" onClick={() => setMobileMenuOpen(false)}>Shopping Cart ({cartCount})</Link>
            <Link to={isAuthenticated ? '/account' : '/login'} onClick={() => setMobileMenuOpen(false)}>
              {isAuthenticated ? `Signed in as ${user.name}` : 'Sign In / Register'} <ArrowRight size={14} />
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}
