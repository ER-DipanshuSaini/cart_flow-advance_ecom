import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  User,
  Package,
  MapPin,
  Shield,
  LogOut,
  ArrowRight,
  Heart,
  Ticket
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import {
  createAddressApi,
  deleteAddressApi,
  getCustomerDashboardCountsApi,
  listAddressesApi,
  updateAddressApi,
} from '../../services/accountsApi';
import { useLocalStorageState } from '../../hooks/useLocalStorageState';
import { useToasts } from '../../hooks/useToasts';
import { Button, ToastContainer } from '../../components/ui';
import {
  listWishlistApi,
  mapStorefrontProduct,
  submitProductReviewApi,
  toggleWishlistApi,
} from '../../services/catalogApi';
import {
  cancelCustomerOrderApi,
  listCustomerOrdersApi,
  mapCustomerOrder,
} from '../../services/ordersApi';
import {
  createCustomerTicketApi,
  getCustomerTicketApi,
  listCustomerTicketsApi,
  mapCustomerTicket,
  replyCustomerTicketApi,
} from '../../services/supportApi';
import OrdersTab from './components/OrdersTab';
import WishlistTab from './components/WishlistTab';
import TicketsTab from './components/TicketsTab';
import ProfileTab from './components/ProfileTab';
import AddressesTab from './components/AddressesTab';
import SecurityTab from './components/SecurityTab';
import OrderSupportModals from './components/OrderSupportModals';
import './CustomerDashboard.css';

const VALID_TABS = ['orders', 'wishlist', 'tickets', 'profile', 'addresses', 'security'];

export default function CustomerDashboard() {
  const { customer, logoutCustomer, updateCustomer } = useAuth();
  const { addToCart, cartItems } = useCart();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState(() => {
    const tabParam = searchParams.get('tab');
    return VALID_TABS.includes(tabParam) ? tabParam : 'orders';
  });

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (VALID_TABS.includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const { toasts, addToast, removeToast } = useToasts();

  // Shared persisted customer states
  const [orders, setOrders] = useState([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [wishlistItems, setWishlistItems] = useState([]);
  const [wishlistLoaded, setWishlistLoaded] = useState(false);
  const [loadingWishlist, setLoadingWishlist] = useState(false);
  const [wishlistError, setWishlistError] = useState('');
  const [reviews, setReviews] = useLocalStorageState('cf_product_reviews', []);
  const [complaints, setComplaints] = useState([]);
  const [ticketsLoaded, setTicketsLoaded] = useState(false);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [ticketsError, setTicketsError] = useState('');
  const [activeTicketDetail, setActiveTicketDetail] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [addressesLoaded, setAddressesLoaded] = useState(false);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [addressesError, setAddressesError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [profileErrors, setProfileErrors] = useState({});
  const [dashboardCounts, setDashboardCounts] = useState({
    ordersCount: 0,
    totalSpent: 0,
    wishlistCount: 0,
    addressesCount: 0,
    ticketsCount: 0,
  });
  const [countsLoaded, setCountsLoaded] = useState(false);

  const refreshDashboardCounts = async () => {
    if (!customer?.id) return;
    try {
      const res = await getCustomerDashboardCountsApi();
      const d = res?.data || {};
      setDashboardCounts({
        ordersCount: Number(d.orders_count || 0),
        totalSpent: Number(d.total_spent || 0),
        wishlistCount: Number(d.wishlist_count || 0),
        addressesCount: Number(d.addresses_count || 0),
        ticketsCount: Number(d.tickets_count || 0),
      });
      setCountsLoaded(true);
    } catch {
      // Keep existing counts if background count fetch fails
    }
  };

  useEffect(() => {
    if (!customer?.id) {
      setDashboardCounts({
        ordersCount: 0,
        totalSpent: 0,
        wishlistCount: 0,
        addressesCount: 0,
        ticketsCount: 0,
      });
      setCountsLoaded(false);
      return;
    }
    refreshDashboardCounts();
  }, [customer?.id]);

  const mapApiAddress = (a) => ({
    id: a.id,
    label: a.label || 'Home',
    name: a.full_name || '',
    phone: a.phone || '',
    address: a.line1 || '',
    landmark: a.line2 || '',
    city: a.city || '',
    state: a.state || '',
    postalCode: a.pincode || '',
    country: a.country || 'India',
    isDefault: Boolean(a.is_default),
  });

  const refreshAddresses = async () => {
    setLoadingAddresses(true);
    setAddressesError('');
    try {
      const res = await listAddressesApi();
      const rows = Array.isArray(res?.data) ? res.data : [];
      setAddresses(rows.map(mapApiAddress));
      setAddressesLoaded(true);
    } catch (err) {
      setAddressesError(err?.message || 'Could not load saved addresses. Please try again.');
    } finally {
      setLoadingAddresses(false);
    }
  };

  const refreshWishlist = async () => {
    if (!customer?.id) return;
    setLoadingWishlist(true);
    setWishlistError('');
    try {
      const res = await listWishlistApi({ page_size: 100 });
      const rows = Array.isArray(res?.data) ? res.data : [];
      setWishlistItems(rows.map((row) => mapStorefrontProduct(row.product)).filter(Boolean));
      setWishlistLoaded(true);
    } catch (err) {
      setWishlistError(err?.message || 'Could not load your wishlist. Please try again.');
    } finally {
      setLoadingWishlist(false);
    }
  };

  useEffect(() => {
    if (!customer?.id) {
      setAddresses([]);
      setAddressesLoaded(false);
      setAddressesError('');
      return;
    }
    if (activeTab === 'addresses') {
      refreshAddresses();
    }
  }, [customer?.id, activeTab]);

  useEffect(() => {
    if (!customer?.id) {
      setWishlistItems([]);
      setWishlistLoaded(false);
      setWishlistError('');
      return;
    }
    if (activeTab === 'wishlist') {
      refreshWishlist();
    }
  }, [customer?.id, activeTab]);

  const refreshOrders = async () => {
    if (!customer?.id) return;
    setLoadingOrders(true);
    setOrdersError('');
    try {
      const res = await listCustomerOrdersApi();
      const rows = Array.isArray(res?.data) ? res.data : [];
      setOrders(rows.map(mapCustomerOrder).filter(Boolean));
      setOrdersLoaded(true);
    } catch (err) {
      setOrdersError(err?.message || 'Could not load your orders. Please try again.');
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    if (!customer?.id) {
      setOrders([]);
      setOrdersLoaded(false);
      setOrdersError('');
      return;
    }
    if (activeTab === 'orders') {
      refreshOrders();
    }
  }, [customer?.id, activeTab]);

  const refreshTickets = async () => {
    if (!customer?.id) return;
    setLoadingTickets(true);
    setTicketsError('');
    try {
      const res = await listCustomerTicketsApi();
      const rows = Array.isArray(res?.data) ? res.data : [];
      setComplaints(rows.map(mapCustomerTicket).filter(Boolean));
      setTicketsLoaded(true);
    } catch (err) {
      setTicketsError(err?.message || 'Could not load your tickets. Please try again.');
    } finally {
      setLoadingTickets(false);
    }
  };

  useEffect(() => {
    if (!customer?.id) {
      setComplaints([]);
      setTicketsLoaded(false);
      setTicketsError('');
      setActiveTicketDetail(null);
      return;
    }
    if (activeTab === 'tickets') {
      refreshTickets();
    }
  }, [customer?.id, activeTab]);

  // Profile Form State (email is fixed/readOnly)
  const [profileForm, setProfileForm] = useState({
    firstName: customer?.firstName || '',
    lastName: customer?.lastName || '',
    phone: customer?.phone || '',
    profilePic: customer?.profilePic || '',
  });

  useEffect(() => {
    setProfileForm({
      firstName: customer?.firstName || '',
      lastName: customer?.lastName || '',
      phone: customer?.phone || '',
      profilePic: customer?.profilePic || '',
    });
  }, [customer]);

  // Support & Review Modals State
  const [reviewModal, setReviewModal] = useState({ open: false, orderId: '', item: null });
  const [complaintModal, setComplaintModal] = useState({ open: false, order: null });
  const [cancelModal, setCancelModal] = useState({ open: false, order: null });
  const [activeTicketId, setActiveTicketId] = useState(null);

  const activeTicket = useMemo(
    () =>
      activeTicketDetail ||
      complaints.find((t) => t.id === activeTicketId || t.dbId === activeTicketId) ||
      null,
    [activeTicketDetail, complaints, activeTicketId]
  );

  const handleOpenTicket = async (ticketIdOrNumber) => {
    setActiveTicketId(ticketIdOrNumber);
    const localMatch = complaints.find(
      (t) => t.id === ticketIdOrNumber || t.dbId === ticketIdOrNumber
    );
    if (!localMatch?.dbId) return;
    try {
      const res = await getCustomerTicketApi(localMatch.dbId);
      if (res?.data) {
        setActiveTicketDetail(mapCustomerTicket(res.data));
      }
    } catch {
      // Keep summary card data if detail fetch fails
    }
  };

  const handleCloseTicket = () => {
    setActiveTicketId(null);
    setActiveTicketDetail(null);
  };

  // KPIs
  const totalSpent = useMemo(() => {
    if (!ordersLoaded) return dashboardCounts.totalSpent;
    return orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + (Number(o.total) || 0), 0);
  }, [orders, ordersLoaded, dashboardCounts.totalSpent]);

  const ordersCountDisplay = ordersLoaded ? orders.length : dashboardCounts.ordersCount;
  const wishlistCountDisplay = wishlistLoaded ? wishlistItems.length : dashboardCounts.wishlistCount;
  const addressesCountDisplay = addressesLoaded ? addresses.length : dashboardCounts.addressesCount;
  const ticketsCountDisplay = ticketsLoaded ? complaints.length : dashboardCounts.ticketsCount;
  const defaultAddress = addressesLoaded
    ? addresses[0] || null
    : customer?.defaultAddress || null;

  const handleLogout = () => {
    logoutCustomer();
    navigate('/login');
  };

  // Profile Handlers
  const handleProfilePicChange = async (e) => {
    const input = e.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      addToast('error', 'Invalid File', 'Please select a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      addToast('error', 'Image Too Large', 'Please choose an image smaller than 2 MB.');
      return;
    }
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append('profile_pic', file);
      await updateCustomer(formData);
      addToast('success', 'Photo Updated', 'Your profile photo has been updated.');
    } catch (err) {
      addToast('error', 'Upload Failed', err.message || 'Could not update profile photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemoveProfilePic = async () => {
    setUploadingPhoto(true);
    try {
      await updateCustomer({ profilePic: null });
      addToast('info', 'Photo Removed', 'Profile photo has been reset to your initials.');
    } catch (err) {
      addToast('error', 'Update Failed', err.message || 'Could not remove photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const firstName = profileForm.firstName.trim();
    const lastName = profileForm.lastName.trim();
    const phone = profileForm.phone.trim();
    const nextErrors = {};
    if (!firstName) nextErrors.firstName = 'First name is required.';
    if (phone && !/^[+\d\s()-]{7,20}$/.test(phone)) {
      nextErrors.phone = 'Enter a valid phone number.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setProfileErrors(nextErrors);
      addToast('error', 'Invalid Input', Object.values(nextErrors)[0]);
      return;
    }

    setProfileErrors({});
    setSavingProfile(true);
    try {
      await updateCustomer({
        firstName,
        lastName,
        phone,
      });
      addToast('success', 'Profile Updated', 'Your profile details have been saved.');
    } catch (err) {
      if (err?.errors) {
        setProfileErrors({
          firstName: err.errors.first_name?.[0],
          lastName: err.errors.last_name?.[0],
          phone: err.errors.phone?.[0],
        });
      }
      addToast('error', 'Save Failed', err.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  // Product Redirect
  const handleOpenProduct = (productId) => {
    if (productId) navigate(`/product/${productId}`);
  };

  // Order Handlers
  const handleViewReceipt = (order) => {
    navigate('/order-confirmation', {
      state: {
        orderId: order.id,
        items: order.items.map((item, idx) => ({
          id: item.id || idx,
          title: item.title,
          variant: item.size || 'Standard',
          price: item.price,
          quantity: item.qty || 1,
          imageUrl: item.image,
        })),
        subtotal: order.subtotal || order.total,
        shippingFee: order.shippingFee ?? 0,
        taxFee: order.taxFee ?? 0,
        couponDiscount: order.couponDiscount ?? 0,
        totalAmount: order.total,
        paymentMethod: order.paymentMethod || 'cod',
        gatewayResponse: order.gatewayResponse || {
          gateway: 'CartFlow Checkout',
          transactionId: `TXN-${order.id}`,
          method: 'Standard',
          paymentState: order.status === 'Cancelled' ? 'Refunded' : 'Captured',
          status: 'SUCCESS',
        },
        deliveryAddress: order.deliveryAddress || defaultAddress || {
          name: customer?.name || 'Customer',
          address: 'Saved Delivery Address',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400018',
        },
        estimatedDeliveryDate: order.estimatedDelivery,
        createdAt: order.createdAt || order.date,
      },
    });
  };

  const handleConfirmCancelOrder = async ({ reason, note }) => {
    const orderTarget = cancelModal.order;
    if (!orderTarget?.dbId) return;
    const fullReason = note?.trim() ? `${reason}: ${note.trim()}` : reason;
    try {
      await cancelCustomerOrderApi(orderTarget.dbId, fullReason);
      await refreshOrders();
      setCancelModal({ open: false, order: null });
      addToast('info', 'Order Cancelled', `Order ${orderTarget.id} cancelled: ${reason}`);
    } catch (err) {
      addToast('error', 'Cancel Failed', err?.message || 'Could not cancel this order.');
    }
  };

  const handleBuyAgain = (item) => {
    if (!item?.id || !item?.variantId) {
      if (item?.id) navigate(`/product/${item.id}`);
      return;
    }
    const variantLabel = item.color ? `${item.size} • ${item.color}` : item.size || 'Standard';
    addToCart(
      {
        id: item.id,
        title: item.title,
        price: item.price,
        imageUrl: item.image,
      },
      1,
      variantLabel,
      item.variantId
    );
    addToast('success', 'Added to Bag', `${item.title} added to your shopping bag.`);
  };

  // Review & Complaint Handlers
  const getItemReview = (orderId, productId) =>
    reviews.find((r) => r.orderId === orderId && r.productId === productId) || null;

  const handleSubmitReview = async ({ rating, comment, images }) => {
    const productId = reviewModal.item?.id;
    const customerName = customer?.name || 'Verified Buyer';
    if (productId) {
      try {
        await submitProductReviewApi(productId, { rating, comment, images });
      } catch (err) {
        addToast('error', 'Review Error', err?.message || 'Could not submit review.');
        return;
      }
    }

    const newReview = {
      id: `rev-${Date.now()}`,
      orderId: reviewModal.orderId,
      productId,
      productTitle: reviewModal.item?.title,
      userId: customer?.id,
      userName: customerName,
      avatar: customerName.charAt(0).toUpperCase(),
      rating,
      comment,
      images: images || [],
      verifiedBuyer: true,
      helpfulCount: 0,
      date: 'Just now',
    };

    setReviews((prev) => [newReview, ...prev]);
    setReviewModal({ open: false, orderId: '', item: null });
    addToast('success', 'Review Submitted', 'Thank you! Your review is now live on the product page.');
  };

  const handleSubmitComplaint = async (complaintForm) => {
    const order = complaintModal.order;
    const orderId = order?.id;
    if (!orderId) return;
    if (!complaintForm.description.trim()) {
      addToast('error', 'Message Required', 'Please briefly explain the issue.');
      return;
    }
    const affectedItem = complaintForm.affectedItem || 'Entire Order';
    const subject =
      affectedItem !== 'Entire Order'
        ? `${complaintForm.category} (${affectedItem})`
        : complaintForm.category;
    try {
      const res = await createCustomerTicketApi({
        orderId: order.dbId || null,
        subject,
        category: complaintForm.category,
        message: complaintForm.description.trim(),
        attachments: complaintForm.attachments || [],
      });
      const created = mapCustomerTicket(res?.data);
      if (created) {
        setComplaints((prev) => [created, ...prev]);
      }
      setDashboardCounts((prev) => ({
        ...prev,
        ticketsCount: prev.ticketsCount + 1,
      }));
      setComplaintModal({ open: false, order: null });
      addToast(
        'success',
        'Ticket Raised',
        `Ticket ${created?.id || ''} created for Order ${orderId}.`
      );
    } catch (err) {
      addToast('error', 'Ticket Error', err?.message || 'Could not submit ticket.');
    }
  };

  const handleAddTicketReply = async ({ message, attachments }) => {
    if (!activeTicket?.dbId) return;
    try {
      await replyCustomerTicketApi(activeTicket.dbId, {
        body: message,
        attachments: attachments || [],
      });
      const detailRes = await getCustomerTicketApi(activeTicket.dbId);
      if (detailRes?.data) {
        const updated = mapCustomerTicket(detailRes.data);
        setActiveTicketDetail(updated);
        setComplaints((prev) =>
          prev.map((t) => (t.dbId === updated.dbId ? updated : t))
        );
      }
      addToast('success', 'Update Added', 'Your message has been added to the ticket timelog.');
    } catch (err) {
      addToast('error', 'Reply Error', err?.message || 'Could not send reply.');
    }
  };

  // Wishlist Handlers
  const handleMoveWishlistToCart = (item) => {
    addToCart(
      item,
      1,
      item.defaultSize || item.sizes?.[0] || 'Standard'
    );
    addToast('success', 'Added to Bag', `${item.title} added to your shopping bag.`);
  };

  const handleRemoveFromWishlist = async (productId) => {
    try {
      const res = await toggleWishlistApi(productId);
      setWishlistItems((prev) => prev.filter((item) => item.id !== productId));
      setDashboardCounts((prev) => ({
        ...prev,
        wishlistCount: Math.max(0, prev.wishlistCount - 1),
      }));
      addToast('info', 'Removed from Wishlist', res?.message || 'Removed from wishlist.');
    } catch (err) {
      addToast('error', 'Wishlist Error', err?.message || 'Could not remove item from wishlist.');
    }
  };

  // Address Handlers
  const handleSaveAddress = async ({ isDefault, isEdit, id: addrId, ...cleanAddr }) => {
    const payload = {
      label: cleanAddr.label || 'Home',
      full_name: cleanAddr.name,
      phone: cleanAddr.phone,
      line1: cleanAddr.address,
      line2: cleanAddr.landmark || '',
      city: cleanAddr.city,
      state: cleanAddr.state,
      pincode: cleanAddr.postalCode,
      country: cleanAddr.country || 'India',
      is_default: Boolean(isDefault),
    };
    try {
      if (isEdit && addrId) {
        await updateAddressApi(addrId, payload);
      } else {
        await createAddressApi(payload);
      }
      await refreshAddresses();
      addToast('success', isEdit ? 'Address Updated' : 'Address Added', 'Your saved addresses have been updated.');
    } catch (err) {
      addToast('error', 'Address Action Blocked', err.message || 'Could not save address.');
    }
  };

  const handleDeleteAddress = async (id) => {
    try {
      await deleteAddressApi(id);
      await refreshAddresses();
      addToast('info', 'Address Removed', 'Delivery address has been deleted.');
    } catch (err) {
      addToast('error', 'Cannot Delete Address', err.message || 'Could not delete address.');
    }
  };

  const handleSetDefaultAddress = async (id) => {
    try {
      await updateAddressApi(id, { is_default: true });
      await refreshAddresses();
      addToast('success', 'Default Updated', 'Primary delivery address updated.');
    } catch (err) {
      addToast('error', 'Update Failed', err.message || 'Could not set default address.');
    }
  };

  const sidebarItems = [
    { id: 'orders', label: 'My Orders', icon: Package, ...(ordersLoaded || countsLoaded ? { count: ordersCountDisplay } : {}) },
    { id: 'wishlist', label: 'Wishlist', icon: Heart, ...(wishlistLoaded || countsLoaded ? { count: wishlistCountDisplay } : {}) },
    { id: 'tickets', label: 'Raised Tickets', icon: Ticket, ...(ticketsLoaded || countsLoaded ? { count: ticketsCountDisplay } : {}) },
    { id: 'profile', label: 'Profile Details', icon: User },
    { id: 'addresses', label: 'Saved Addresses', icon: MapPin, ...(addressesLoaded || countsLoaded ? { count: addressesCountDisplay } : {}) },
    { id: 'security', label: 'Security', icon: Shield },
  ];

  return (
    <div className="cf-store-container cf-customer-dashboard-wrap">
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      {/* Header Profile Banner */}
      <div className="cf-cust-header-banner">
        <div className="cf-cust-profile-cell">
          <div className="cf-cust-avatar-large">
            {customer?.profilePic ? (
              <img src={customer.profilePic} alt={customer?.name || 'User'} className="cf-cust-avatar-img" />
            ) : (
              customer?.avatar || customer?.name?.charAt(0) || 'C'
            )}
          </div>
          <div className="cf-cust-user-info">
            <div className="cf-cust-name-row">
              <h1 className="cf-cust-name">{customer?.name || 'CartFlow User'}</h1>
            </div>
            <p className="cf-cust-email-line">
              {customer?.email || 'customer@cartflow.in'}
              {customer?.phone ? ` • ${customer.phone}` : ''}
            </p>
          </div>
        </div>

        <div className="cf-cust-stats-strip">
          <div className="cf-cust-stat-item">
            <span className="cf-cust-stat-val">{ordersLoaded || countsLoaded ? ordersCountDisplay : '—'}</span>
            <span className="cf-cust-stat-label">Orders</span>
          </div>
          <div className="cf-cust-stat-divider" />
          <div className="cf-cust-stat-item">
            <span className="cf-cust-stat-val">{ordersLoaded || countsLoaded ? `₹${totalSpent.toLocaleString('en-IN')}` : '—'}</span>
            <span className="cf-cust-stat-label">Total Spent</span>
          </div>
          <div className="cf-cust-stat-divider" />
          <div className="cf-cust-stat-item">
            <span className="cf-cust-stat-val">{wishlistLoaded || countsLoaded ? wishlistCountDisplay : '—'}</span>
            <span className="cf-cust-stat-label">Wishlist</span>
          </div>
          <div className="cf-cust-stat-divider" />
          <div className="cf-cust-stat-item">
            <span className="cf-cust-stat-val">{ticketsLoaded || countsLoaded ? ticketsCountDisplay : '—'}</span>
            <span className="cf-cust-stat-label">Tickets</span>
          </div>
          <div className="cf-cust-stat-divider" />
          <Button
            variant="outline"
            size="sm"
            icon={LogOut}
            onClick={handleLogout}
            className="cf-cust-logout-btn"
          >
            Sign Out
          </Button>
        </div>
      </div>

      {/* Dashboard Split Layout */}
      <div className="cf-cust-layout-grid">
        <aside className="cf-cust-sidebar">
          <div className="cf-cust-nav-menu">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`cf-cust-nav-link ${activeTab === item.id ? 'is-active' : ''}`}
                  onClick={() => handleTabChange(item.id)}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span className="cf-cust-nav-count">{item.count}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="cf-cust-concierge-card">
            <h4>Shopping Bag ({cartItems.length})</h4>
            <p>Ready to checkout or explore new arrivals in the store?</p>
            <Link to={cartItems.length > 0 ? '/cart' : '/shop'} className="cf-cust-concierge-link">
              {cartItems.length > 0 ? 'Go to Cart' : 'Browse Store'} <ArrowRight size={13} />
            </Link>
          </div>
        </aside>

        <main className="cf-cust-content-area">
          {activeTab === 'orders' && (
            <OrdersTab
              orders={orders}
              loading={loadingOrders}
              error={ordersError}
              onRetry={refreshOrders}
              complaints={complaints}
              getItemReview={getItemReview}
              onOpenProduct={handleOpenProduct}
              onOpenReview={(orderId, item) => setReviewModal({ open: true, orderId, item })}
              onViewReview={(productId) =>
                navigate(`/product/${productId}?view=user-review#cf-reviews-anchor`)
              }
              onOpenComplaint={(order) => setComplaintModal({ open: true, order })}
              onOpenTicket={handleOpenTicket}
              onViewReceipt={handleViewReceipt}
              onCancelOrder={(order) => setCancelModal({ open: true, order })}
              onBuyAgain={handleBuyAgain}
            />
          )}

          {activeTab === 'wishlist' && (
            <WishlistTab
              wishlistItems={wishlistItems}
              loading={loadingWishlist}
              error={wishlistError}
              onRetry={refreshWishlist}
              onOpenProduct={handleOpenProduct}
              onMoveToCart={handleMoveWishlistToCart}
              onRemove={handleRemoveFromWishlist}
            />
          )}

          {activeTab === 'tickets' && (
            <TicketsTab
              complaints={complaints}
              loading={loadingTickets}
              error={ticketsError}
              onRetry={refreshTickets}
              onOpenTicket={handleOpenTicket}
              onGoToOrders={() => handleTabChange('orders')}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileTab
              customer={customer}
              profileForm={profileForm}
              setProfileForm={setProfileForm}
              profileErrors={profileErrors}
              setProfileErrors={setProfileErrors}
              defaultAddress={defaultAddress}
              savingProfile={savingProfile}
              uploadingPhoto={uploadingPhoto}
              onProfilePicChange={handleProfilePicChange}
              onRemoveProfilePic={handleRemoveProfilePic}
              onSaveProfile={handleSaveProfile}
              onManageAddresses={() => handleTabChange('addresses')}
            />
          )}

          {activeTab === 'addresses' && (
            <AddressesTab
              customer={customer}
              addresses={addresses}
              loading={loadingAddresses}
              error={addressesError}
              onRetry={refreshAddresses}
              onSaveAddress={handleSaveAddress}
              onDeleteAddress={handleDeleteAddress}
              onSetDefaultAddress={handleSetDefaultAddress}
            />
          )}

          {activeTab === 'security' && (
            <SecurityTab
              customer={customer}
              onPasswordUpdated={() =>
                addToast('success', 'Password Updated', 'Your account password has been changed.')
              }
              onLogout={handleLogout}
            />
          )}
        </main>
      </div>

      <OrderSupportModals
        reviewModal={reviewModal}
        onCloseReview={() => setReviewModal({ open: false, orderId: '', item: null })}
        onSubmitReview={handleSubmitReview}
        complaintModal={complaintModal}
        onCloseComplaint={() => setComplaintModal({ open: false, order: null })}
        onSubmitComplaint={handleSubmitComplaint}
        onUploadError={(msg) => addToast('error', 'Upload Error', msg)}
        cancelModal={cancelModal}
        onCloseCancel={() => setCancelModal({ open: false, order: null })}
        onConfirmCancel={handleConfirmCancelOrder}
        activeTicket={activeTicket}
        onCloseTicket={handleCloseTicket}
        onAddTicketReply={handleAddTicketReply}
      />
    </div>
  );
}
