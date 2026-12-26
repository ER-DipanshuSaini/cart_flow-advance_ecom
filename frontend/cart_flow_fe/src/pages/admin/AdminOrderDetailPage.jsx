import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Package,
  Send,
  Phone,
  Mail,
  ExternalLink,
  RotateCcw,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ToastContainer,
  WaveLoader,
} from '../../components/ui';
import ActivityTimeline from '../../components/common/ActivityTimeline';
import { useToasts } from '../../hooks/useToasts';
import {
  generateWaybill,
  getOrderStatusMeta,
} from '../../data/adminOrders';
import {
  getAdminOrderApi,
  mapAdminOrder,
  updateAdminOrderApi,
} from '../../services/ordersApi';
import './AdminConsole.css';

const FALLBACK_ITEM_IMG = '/placeholder-product.svg';

const VARIANT_COLOR_HEX = {
  obsidian: '#111827',
  black: '#111827',
  'ecru cream': '#f3ead8',
  ivory: '#f5f0e6',
  sandstone: '#c8b49a',
  charcoal: '#36454f',
  espresso: '#4b3621',
  'royal navy': '#1e3a8a',
  navy: '#1e3a8a',
  olive: '#556b2f',
  burgundy: '#6b1d2f',
  slate: '#475569',
};

const resolveVariantColorHex = (colorName, matchedProduct) => {
  const clean = String(colorName || '').trim().toLowerCase();
  if (!clean) return null;
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(clean)) return clean;
  if (VARIANT_COLOR_HEX[clean]) return VARIANT_COLOR_HEX[clean];
  const productColors = matchedProduct?.colors || [];
  if (productColors.length > 0 && /^#/.test(productColors[0])) return productColors[0];
  return '#94a3b8';
};

export default function AdminOrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toasts, addToast, removeToast } = useToasts();

  const [order, setOrder] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [waybill, setWaybill] = useState('');
  const [commentText, setCommentText] = useState('');

  const fetchOrder = () => {
    setLoadingOrder(true);
    setLoadError('');
    getAdminOrderApi(id)
      .then((res) => {
        const mapped = mapAdminOrder(res?.data);
        setOrder(mapped);
        setWaybill(mapped?.waybill || '');
      })
      .catch((err) => {
        setOrder(null);
        if (err?.statusCode !== 404) {
          setLoadError(err?.message || 'Could not load order details.');
        }
      })
      .finally(() => {
        setLoadingOrder(false);
      });
  };

  useEffect(() => {
    fetchOrder();
  }, [id]);

  const renderCardLoader = (minHeight = '140px') => (
    <div
      style={{
        minHeight,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <WaveLoader size="md" variant="primary" />
    </div>
  );

  if (loadingOrder) {
    return (
      <div className="cf-admin-content-inner">
        <div className="cf-shopify-topbar">
          <div className="cf-shopify-topbar-left">
            <button
              type="button"
              className="cf-admin-back-chevron-btn"
              onClick={() => navigate('/admin/orders')}
              title="Back to Orders"
              aria-label="Back to Orders"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="cf-shopify-title-block">
              <div className="cf-shopify-title-row">
                <h1 className="cf-shopify-page-title">Order Details</h1>
              </div>
            </div>
          </div>
        </div>

        <div className="cf-shopify-workspace-grid">
          <div className="cf-shopify-main-col">
            <Card className="cf-admin-order-unified-card">
              <Card.Header title="Order Items & Payment" />
              <Card.Body>{renderCardLoader('240px')}</Card.Body>
            </Card>
            <Card>
              <Card.Header
                title="Timeline"
                subtitle="Only you and other staff can see internal comments"
              />
              <Card.Body>{renderCardLoader('120px')}</Card.Body>
            </Card>
          </div>

          <div className="cf-shopify-side-col">
            <Card>
              <Card.Header title="Logistics" />
              <Card.Body>{renderCardLoader('180px')}</Card.Body>
            </Card>
            <Card>
              <Card.Header title="Customer & Addresses" />
              <Card.Body>{renderCardLoader('200px')}</Card.Body>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="cf-admin-content-inner">
        <Card>
          <Card.Header title="Could Not Load Order" subtitle={loadError} />
          <Card.Body style={{ display: 'flex', gap: '10px' }}>
            <Button variant="primary" onClick={fetchOrder}>
              Retry
            </Button>
            <Button variant="outline" onClick={() => navigate('/admin/orders')}>
              Back to Orders
            </Button>
          </Card.Body>
        </Card>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="cf-admin-content-inner">
        <Card>
          <Card.Header title="Order Not Found" subtitle={`No order matches ID "${id}".`} />
          <Card.Body>
            <Button variant="primary" onClick={() => navigate('/admin/orders')}>
              Back to Orders
            </Button>
          </Card.Body>
        </Card>
      </div>
    );
  }

  const matchedCustomer = null;
  const inventoryProducts = [];

  const nowTimestamp = () =>
    new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const persistOrderPatch = (patch, timelineEvent) => {
    setOrder((prev) =>
      prev
        ? {
          ...prev,
          ...patch,
          timeline: timelineEvent ? [timelineEvent, ...(prev.timeline || [])] : prev.timeline,
        }
        : prev
    );
  };

  const STAGE_DEFS = {
    package: { key: 'package', label: 'Package', statusValue: 'Package', tone: 'address' },
    dispatch: { key: 'dispatch', label: 'Dispatch', statusValue: 'Dispatch', tone: 'order' },
    delivered: { key: 'delivered', label: 'Delivered', statusValue: 'Delivered', tone: 'order' },
    return_initiate: {
      key: 'return_initiate',
      label: 'Return Initiated',
      statusValue: 'Return Initiated',
      tone: 'address',
      variant: 'warning',
    },
    return_pickup: {
      key: 'return_pickup',
      label: 'Return Pickup',
      statusValue: 'Return Pickup',
      tone: 'address',
      variant: 'warning',
    },
    return_complete: {
      key: 'return_complete',
      label: 'Return Complete',
      statusValue: 'Return Complete',
      tone: 'order',
    },
    cancel: {
      key: 'cancel',
      label: 'Cancelled',
      statusValue: 'Cancelled',
      tone: 'address',
      variant: 'danger',
    },
  };

  const deriveInitialStages = (ord) => {
    if (Array.isArray(ord?.logisticsStages)) return ord.logisticsStages;
    const s = ord?.status;
    if (s === 'Package' || s === 'Packed' || s === 'Processing') {
      return [{ ...STAGE_DEFS.package, completed: false, addedAt: ord.date, completedAt: null }];
    }
    if (s === 'Dispatch' || s === 'Picked Up' || s === 'In Transit' || s === 'Out for Delivery') {
      return [
        { ...STAGE_DEFS.package, completed: true, addedAt: ord.date, completedAt: ord.date },
        { ...STAGE_DEFS.dispatch, completed: false, addedAt: ord.date, completedAt: null },
      ];
    }
    if (s === 'Delivered') {
      return [
        { ...STAGE_DEFS.package, completed: true, addedAt: ord.date, completedAt: ord.date },
        { ...STAGE_DEFS.dispatch, completed: true, addedAt: ord.date, completedAt: ord.date },
        { ...STAGE_DEFS.delivered, completed: true, addedAt: ord.date, completedAt: ord.date },
      ];
    }
    if (s === 'Cancelled') {
      const titles = (ord?.timeline || []).map((ev) => String(ev.title || '').toLowerCase());
      const preStages = [];
      if (titles.some((t) => t.includes('package') || t.includes('dispatch'))) {
        preStages.push({ ...STAGE_DEFS.package, completed: true, addedAt: ord.date, completedAt: ord.date });
      }
      if (titles.some((t) => t.includes('dispatch'))) {
        preStages.push({ ...STAGE_DEFS.dispatch, completed: true, addedAt: ord.date, completedAt: ord.date });
      }
      return [
        ...preStages,
        { ...STAGE_DEFS.cancel, completed: true, addedAt: ord.date, completedAt: ord.date },
      ];
    }
    return [];
  };

  const activeStages = deriveInitialStages(order);
  const pendingStage = activeStages.find((st) => !st.completed) || null;
  const lastCompletedKey =
    [...activeStages].reverse().find((st) => st.completed)?.key || 'confirmed';

  const getNextStageButtons = () => {
    if (pendingStage) return [];
    if (lastCompletedKey === 'confirmed') {
      return [
        {
          key: 'package',
          label: 'Package',
          hint: 'Pack & print label',
          icon: Package,
          tone: 'primary',
        },
        {
          key: 'cancel',
          label: 'Cancel',
          hint: 'Void this order',
          icon: XCircle,
          tone: 'danger',
        },
      ];
    }
    if (lastCompletedKey === 'package') {
      return [
        {
          key: 'dispatch',
          label: 'Dispatch',
          hint: 'Hand over to fleet',
          icon: Truck,
          tone: 'primary',
        },
        {
          key: 'cancel',
          label: 'Cancel',
          hint: 'Void this order',
          icon: XCircle,
          tone: 'danger',
        },
      ];
    }
    if (lastCompletedKey === 'dispatch') {
      return [
        {
          key: 'delivered',
          label: 'Delivered',
          hint: 'Confirm delivery',
          icon: CheckCircle2,
          tone: 'primary',
        },
        {
          key: 'cancel',
          label: 'Cancel',
          hint: 'Void this order',
          icon: XCircle,
          tone: 'danger',
        },
      ];
    }
    if (lastCompletedKey === 'delivered') {
      return [
        {
          key: 'return_initiate',
          label: 'Return Initiate',
          hint: 'Start return flow',
          icon: RotateCcw,
          tone: 'primary',
        },
      ];
    }
    if (lastCompletedKey === 'return_initiate') {
      return [
        {
          key: 'return_pickup',
          label: 'Return Pickup',
          hint: 'Collect from customer',
          icon: Truck,
          tone: 'primary',
        },
      ];
    }
    if (lastCompletedKey === 'return_pickup') {
      return [
        {
          key: 'return_complete',
          label: 'Return Complete',
          hint: 'Finish return cycle',
          icon: CheckCircle2,
          tone: 'primary',
        },
      ];
    }
    return [];
  };

  const handleAddStage = (stageKey) => {
    if (pendingStage) return;
    const def = STAGE_DEFS[stageKey];
    if (!def) return;
    const ts = nowTimestamp();
    const fleetName =
      order.courier && order.courier !== 'Pending Assignment'
        ? order.courier
        : 'CartFlow Express';
    const resolvedWaybill =
      waybill.trim() ||
      order.waybill ||
      (stageKey === 'package' || stageKey === 'dispatch' ? generateWaybill(fleetName) : '');

    if (resolvedWaybill && resolvedWaybill !== waybill) {
      setWaybill(resolvedWaybill);
    }

    const nextStages = [
      ...activeStages,
      {
        key: def.key,
        label: def.label,
        statusValue: def.statusValue,
        variant: def.variant || null,
        completed: false,
        addedAt: ts,
        completedAt: null,
      },
    ];

    persistOrderPatch(
      {
        courier: fleetName,
        service:
          order.service && order.service !== 'Awaiting Courier'
            ? order.service
            : 'In-House Logistics',
        waybill: resolvedWaybill,
        status: def.statusValue,
        logisticsStages: nextStages,
      },
      {
        id: `ord-stg-${Date.now()}`,
        title: `${def.label} stage added`,
        description: `CartFlow In-House Logistics${resolvedWaybill ? ` • Tracking ${resolvedWaybill}` : ''}`,
        timestamp: ts,
        tone: def.tone,
      }
    );
    addToast('info', 'Stage Added', `${def.label} added — mark as complete when done.`);
  };

  const handleCompleteStage = async (stageKey) => {
    const ts = nowTimestamp();
    const target = activeStages.find((st) => st.key === stageKey);
    if (!target || target.completed) return;
    const nextStages = activeStages.map((st) =>
      st.key === stageKey ? { ...st, completed: true, completedAt: ts } : st
    );
    try {
      const payload = {
        status: target.statusValue,
        note: `${target.label} marked as complete`,
        ...(target.statusValue === 'Delivered' ? { payment_status: 'Paid' } : {}),
      };
      const res = await updateAdminOrderApi(order.dbId, payload);
      const updated = mapAdminOrder(res?.data);
      if (updated) {
        setOrder({ ...updated, logisticsStages: nextStages, waybill: waybill || order.waybill });
      }
      addToast('success', 'Stage Completed', `${target.label} marked as complete.`);
    } catch (err) {
      addToast('error', 'Update Failed', err?.message || 'Could not update order stage.');
    }
  };

  const handleRemoveStage = (stageKey) => {
    const target = activeStages.find((st) => st.key === stageKey);
    if (!target || target.completed) return;
    const nextStages = activeStages.filter((st) => st.key !== stageKey);
    const fallbackStatus =
      [...nextStages].reverse().find((st) => st.completed)?.statusValue || 'Confirmed';
    const ts = nowTimestamp();
    persistOrderPatch(
      {
        status: fallbackStatus,
        logisticsStages: nextStages,
      },
      {
        id: `ord-rem-${Date.now()}`,
        title: `${target.label} stage removed`,
        description: `Reverted active status to ${getOrderStatusMeta(fallbackStatus).label}`,
        timestamp: ts,
        tone: 'address',
      }
    );
    addToast('info', 'Stage Removed', `${target.label} removed.`);
  };

  // TODO: Replace with backend PDF download API when ready
  const handleDownloadFile = (filename, title, bodyHtml) => {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>body{font-family:system-ui,sans-serif;padding:24px;color:#111;max-width:720px;margin:auto}h1{font-size:20px;margin:0 0 6px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border-bottom:1px solid #e5e7eb;padding:8px 6px;text-align:left;font-size:13px}.muted{color:#6b7280;font-size:12px}.total{font-weight:700;font-size:15px}</style></head><body>${bodyHtml}</body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    addToast('success', 'Downloaded', `${filename} saved.`);
  };

  const handleDownloadInvoice = () => {
    handleDownloadFile(
      `invoice-${order.id}.html`,
      `Invoice - ${order.id}`,
      `<h1>CARTFLOW TAX INVOICE</h1><p class="muted">Order #${order.id} • ${order.date}</p><p><strong>Billed To:</strong> ${order.customer}<br/>${order.shippingAddress}</p><table><thead><tr><th>Item</th><th>Qty</th><th>Amount</th></tr></thead><tbody>${(
        order.itemsList || []
      )
        .map(
          (i) =>
            `<tr><td>${i.title} (${i.variant})</td><td>${i.qty}</td><td>₹${(
              Number(i.price) * Number(i.qty)
            ).toLocaleString('en-IN')}</td></tr>`
        )
        .join('')}</tbody></table><p class="total">Total Paid: ₹${Number(
          order.total
        ).toLocaleString('en-IN')} (${order.paymentStatus || 'Paid'})</p>`
    );
  };

  const handleDownloadLabel = () => {
    let activeTracking = waybill || order.waybill;
    if (!activeTracking) {
      activeTracking = generateWaybill(order.courier || 'CartFlow Express');
      setWaybill(activeTracking);
      persistOrderPatch(
        {
          waybill: activeTracking,
          courier: order.courier || 'CartFlow Express',
        },
        null
      );
    }
    handleDownloadFile(
      `label-${order.id}.html`,
      `Shipping Label - ${order.id}`,
      `<h1>CARTFLOW LOGISTICS</h1><p class="muted">In-House Fleet • ${order.id}</p><hr/><p><strong>SHIP TO:</strong><br/>${order.customer}<br/>${order.shippingAddress}</p><p><strong>Tracking ID:</strong> ${activeTracking}<br/><strong>Weight:</strong> ${order.weight || '1.2 kg'}</p>`
    );
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    const clean = commentText.trim();
    if (!clean) return;

    try {
      const res = await updateAdminOrderApi(order.dbId, { note: clean });
      const updated = mapAdminOrder(res?.data);
      if (updated) {
        setOrder((prev) => ({
          ...updated,
          logisticsStages: prev?.logisticsStages,
          waybill: prev?.waybill,
        }));
      }
      setCommentText('');
      addToast('info', 'Comment Posted', 'Added note to order timeline.');
    } catch (err) {
      addToast('error', 'Comment Failed', err?.message || 'Could not save note.');
    }
  };

  const statusMeta = getOrderStatusMeta(order.status);
  const nextStageButtons = getNextStageButtons();
  const subtotal = Number(order.subtotal ?? order.total ?? 0);
  const discount = Number(order.discount || 0);
  const shippingFee = Number(order.shippingFee || 0);
  const totalItemsQty = (order.itemsList || []).reduce((s, i) => s + Number(i.qty || 1), 0);

  const paymentRec = order.paymentDetail || null;
  const isCodOrder =
    paymentRec?.gateway === 'COD' ||
    String(order.payment || '').toLowerCase().includes('cash');
  const gatewayLabel = paymentRec?.gateway || (isCodOrder ? 'Cash On Delivery (COD)' : 'Online');
  const transactionId =
    paymentRec?.transaction_id || (isCodOrder ? `COD-${order.id}` : `TXN-${order.id}`);
  const paymentRefId = paymentRec?.method_label || (isCodOrder ? 'Cash / UPI at Doorstep' : 'Online Payment');
  const paymentStateLabel = paymentRec?.status || (order.paymentStatus === 'Paid' ? 'Captured' : 'Pending');

  return (
    <div className="cf-admin-content-inner">
      <ToastContainer toasts={toasts} onClose={removeToast} />

      {/* Topbar */}
      <div className="cf-shopify-topbar">
        <div className="cf-shopify-topbar-left">
          <button
            type="button"
            className="cf-admin-back-chevron-btn"
            onClick={() => navigate('/admin/orders')}
            title="Back to Orders"
            aria-label="Back to Orders"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="cf-shopify-title-block">
            <div className="cf-shopify-title-row">
              <h1 className="cf-shopify-page-title">#{order.id}</h1>
              <Badge
                dot
                size="sm"
                variant={order.paymentStatus === 'Paid' ? 'completed' : 'warning'}
              >
                {order.paymentStatus || 'Paid'}
              </Badge>
              <Badge dot size="sm" variant={statusMeta.variant}>
                {statusMeta.label}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* 2-Column Shopify-style Order Workspace */}
      <div className="cf-shopify-workspace-grid">
        {/* LEFT MAIN COLUMN */}
        <div className="cf-shopify-main-col">
          {/* 1. Unified Order Items & Payment Card */}
          <Card className="cf-admin-order-unified-card">
            <Card.Header
              title={`Order Items & Payment • #${order.id}`}
              action={
                <Badge
                  dot
                  size="sm"
                  variant={order.paymentStatus === 'Paid' ? 'completed' : 'warning'}
                >
                  {order.paymentStatus || 'Paid'}
                </Badge>
              }
            />
            <Card.Body>
              {/* Line Items */}
              <div className="cf-admin-order-items-list">
                {(order.itemsList || []).map((item, idx) => {
                  const matchedProduct =
                    inventoryProducts.find((p) => Number(p.id) === Number(item.productId)) ||
                    inventoryProducts.find(
                      (p) => p.title.toLowerCase() === String(item.title || '').toLowerCase()
                    );
                  const targetProductId = matchedProduct?.id || item.productId;
                  const [sizePart, colorPart] = String(item.variant || '')
                    .split('•')
                    .map((s) => s.trim());
                  const colorHex = resolveVariantColorHex(colorPart, matchedProduct);

                  return (
                    <div key={`${item.title}-${idx}`} className="cf-admin-order-line-row">
                      <img
                        src={matchedProduct?.imageUrl || item.imageUrl || FALLBACK_ITEM_IMG}
                        alt={item.title}
                        className="cf-admin-inv-thumb"
                      />
                      <div className="cf-admin-order-line-meta">
                        <strong>{item.title}</strong>
                        <div className="cf-admin-order-variant-row">
                          {sizePart && (
                            <span className="cf-admin-order-size-pill">Size: {sizePart}</span>
                          )}
                          {colorPart && (
                            <span className="cf-admin-order-color-pill">
                              <span
                                className="cf-admin-order-color-swatch"
                                style={{ backgroundColor: colorHex }}
                              />
                              <span>{colorPart}</span>
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="cf-admin-order-line-price">
                        <span>
                          ₹{Number(item.price).toLocaleString('en-IN')} × {item.qty}
                        </span>
                        <strong>
                          ₹{(Number(item.price) * Number(item.qty)).toLocaleString('en-IN')}
                        </strong>
                        {targetProductId && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            icon={ExternalLink}
                            onClick={() => window.open(`/product/${targetProductId}`, '_blank')}
                          >
                            View in Store
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="cf-admin-order-card-divider" />

              {/* Payment Breakdown */}
              <div className="cf-admin-payment-breakdown">
                <div className="cf-admin-payment-row">
                  <span>Subtotal</span>
                  <span>{totalItemsQty} item(s)</span>
                  <strong>₹{subtotal.toLocaleString('en-IN')}</strong>
                </div>
                <div className="cf-admin-payment-row">
                  <span>Discount</span>
                  <span>{discount > 0 ? 'Applied' : 'None'}</span>
                  <strong>{discount > 0 ? `-₹${discount.toLocaleString('en-IN')}` : '₹0'}</strong>
                </div>
                <div className="cf-admin-payment-row">
                  <span>Shipping</span>
                  <span>
                    {order.service || 'Standard'}
                  </span>
                  <strong>{shippingFee === 0 ? 'FREE' : `₹${shippingFee.toLocaleString('en-IN')}`}</strong>
                </div>
                <div className="cf-admin-payment-row is-total">
                  <strong>Total</strong>
                  <span />
                  <strong>₹{Number(order.total).toLocaleString('en-IN')}</strong>
                </div>
                <div className="cf-admin-payment-row is-paid-foot">
                  <span>
                    {order.paymentStatus === 'Paid' ? 'Paid by customer' : 'Collect on delivery'}
                  </span>
                  <span />
                  <strong>₹{Number(order.total).toLocaleString('en-IN')}</strong>
                </div>
              </div>

              {/* Payment Gateway & Transaction Metadata */}
              <div className="cf-admin-payment-meta-grid">
                <div className="cf-admin-payment-meta-item">
                  <span>Payment Gateway</span>
                  <strong>{gatewayLabel}</strong>
                </div>
                <div className="cf-admin-payment-meta-item">
                  <span>Transaction ID</span>
                  <strong className="is-mono">{transactionId}</strong>
                </div>
                <div className="cf-admin-payment-meta-item">
                  <span>Payment Method</span>
                  <strong>{paymentRefId}</strong>
                </div>
                <div className="cf-admin-payment-meta-item">
                  <span>Payment Status</span>
                  <strong className="is-mono">
                    {paymentStateLabel}
                  </strong>
                </div>
              </div>
            </Card.Body>
          </Card>

          {/* 3. Timeline & Staff Comments Card */}
          <Card>
            <Card.Header
              title="Timeline"
              subtitle="Only you and other staff can see internal comments"
            />
            <Card.Body>
              <form onSubmit={handlePostComment} className="cf-admin-comment-composer">
                <textarea
                  rows={2}
                  placeholder="Leave a staff comment or dispatch note..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handlePostComment(e);
                    }
                  }}
                  className="cf-admin-comment-textarea"
                />
                <div className="cf-admin-comment-footer">
                  <div className="cf-admin-comment-meta">
                    <span className="cf-admin-comment-avatar">AD</span>
                    <span>Internal staff note • Enter to post</span>
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    variant="primary"
                    icon={Send}
                    disabled={!commentText.trim()}
                  >
                    Post
                  </Button>
                </div>
              </form>

              <ActivityTimeline
                items={order.timeline || []}
                emptyText="No order activity yet."
                className="cf-admin-order-timeline"
              />
            </Card.Body>
          </Card>
        </div>

        {/* RIGHT SIDEBAR */}
        <div className="cf-shopify-side-col">
          {/* 1. In-House Logistics Stepper Card */}
          <Card>
            <Card.Header
              title="Logistics"
              action={
                <Badge dot size="sm" variant={statusMeta.variant}>
                  {statusMeta.label}
                </Badge>
              }
            />
            <Card.Body>
              <div className="cf-admin-logistics-stepper">
                {/* Fixed Step 1: Order Confirmed */}
                <div
                  className={`cf-admin-logistics-step is-done ${activeStages.length === 0 ? 'is-last' : ''
                    }`}
                >
                  <div className="cf-admin-logistics-indicator">
                    <span className="cf-admin-logistics-dot">
                      <Check size={12} />
                    </span>
                    {activeStages.length > 0 && <span className="cf-admin-logistics-line" />}
                  </div>
                  <div className="cf-admin-logistics-body">
                    <div className="cf-admin-logistics-row">
                      <div className="cf-admin-logistics-info">
                        <strong>Order Confirmed</strong>
                        <span className="cf-admin-logistics-sub">{order.date}</span>
                      </div>
                      <div className="cf-admin-logistics-actions">
                        <button
                          type="button"
                          className="cf-admin-logistics-doc-btn"
                          onClick={handleDownloadInvoice}
                          title="Download Invoice"
                        >
                          <Download size={12} />
                          <span>Invoice</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Dynamic Stages */}
                {activeStages.map((stage, idx) => {
                  const isLast = idx === activeStages.length - 1;
                  const stateClass = stage.completed
                    ? stage.variant === 'danger'
                      ? 'is-danger'
                      : stage.variant === 'warning'
                        ? 'is-warning'
                        : 'is-done'
                    : 'is-pending';

                  return (
                    <div
                      key={stage.key}
                      className={`cf-admin-logistics-step ${stateClass} ${isLast ? 'is-last' : ''
                        }`}
                    >
                      <div className="cf-admin-logistics-indicator">
                        <span className="cf-admin-logistics-dot">
                          {stage.completed ? (
                            stage.variant === 'danger' ? (
                              <XCircle size={12} />
                            ) : (
                              <Check size={12} />
                            )
                          ) : (
                            idx + 2
                          )}
                        </span>
                        {!isLast && <span className="cf-admin-logistics-line" />}
                      </div>
                      <div className="cf-admin-logistics-body">
                        <div className="cf-admin-logistics-row">
                          <div className="cf-admin-logistics-info">
                            <strong>{stage.label}</strong>
                            <span className="cf-admin-logistics-sub">
                              {stage.completed
                                ? `Completed: ${stage.completedAt}`
                                : `Pending • Added ${stage.addedAt}`}
                            </span>
                          </div>
                          <div className="cf-admin-logistics-actions">
                            {stage.key === 'package' && (
                              <button
                                type="button"
                                className="cf-admin-logistics-doc-btn"
                                onClick={handleDownloadLabel}
                                title="Download Shipping Label"
                              >
                                <Download size={12} />
                                <span>Label</span>
                              </button>
                            )}
                            {!stage.completed ? (
                              <>
                                <button
                                  type="button"
                                  className="cf-admin-logistics-icon-btn is-complete"
                                  onClick={() => handleCompleteStage(stage.key)}
                                  title={
                                    stage.key === 'return_complete'
                                      ? 'Mark as Done'
                                      : 'Mark as Complete'
                                  }
                                  aria-label={`Mark ${stage.label} as complete`}
                                >
                                  <CheckCircle2 size={14} />
                                </button>
                                <button
                                  type="button"
                                  className="cf-admin-logistics-icon-btn is-remove"
                                  onClick={() => handleRemoveStage(stage.key)}
                                  title="Remove incomplete stage"
                                  aria-label={`Remove ${stage.label}`}
                                >
                                  <X size={14} />
                                </button>
                              </>
                            ) : (
                              <span className="cf-admin-logistics-done-tag">
                                <Check size={11} /> Done
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Next Stage Chooser */}
              {pendingStage ? (
                <div className="cf-admin-logistics-pending-box">
                  <Clock size={14} />
                  <span>
                    Mark <strong>{pendingStage.label}</strong> as complete or remove it to take the
                    next step.
                  </span>
                </div>
              ) : nextStageButtons.length > 0 ? (
                <div className="cf-admin-logistics-next-box">
                  <div className="cf-admin-logistics-next-head">
                    <span className="cf-admin-logistics-next-pill">
                      <span className="cf-admin-logistics-pulse" />
                      Next Step Required
                    </span>
                    <span className="cf-admin-logistics-next-sub">
                      Choose an action to move this order forward
                    </span>
                  </div>
                  <div
                    className={`cf-admin-logistics-choice-grid ${nextStageButtons.length === 1 ? 'is-single' : ''
                      }`}
                  >
                    {nextStageButtons.map((btn) => {
                      const IconComp = btn.icon;
                      return (
                        <button
                          key={btn.key}
                          type="button"
                          className={`cf-admin-logistics-choice-btn is-${btn.tone}`}
                          onClick={() => handleAddStage(btn.key)}
                        >
                          <span className="cf-admin-logistics-choice-icon">
                            <IconComp size={15} />
                          </span>
                          <span className="cf-admin-logistics-choice-text">
                            <strong>{btn.label}</strong>
                            <span>{btn.hint}</span>
                          </span>
                          <ChevronRight size={14} className="cf-admin-logistics-choice-arrow" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </Card.Body>
          </Card>

          {/* 2. Customer & Shipping Address Card */}
          <Card>
            <Card.Header title="Customer & Addresses" />
            <Card.Body>
              <div className="cf-admin-order-side-stack">
                <div className="cf-admin-order-side-block">
                  <strong>Customer</strong>
                  <button
                    type="button"
                    className="cf-admin-order-customer-link"
                    onClick={() =>
                      navigate(
                        matchedCustomer
                          ? `/admin/customers/${matchedCustomer.id}`
                          : '/admin/customers'
                      )
                    }
                    title="View customer profile"
                  >
                    <span>{order.customer}</span>
                    <ExternalLink size={12} />
                  </button>
                  {order.email && (
                    <span className="cf-admin-order-side-icon-row">
                      <Mail size={12} /> {order.email}
                    </span>
                  )}
                  <span className="cf-admin-order-side-icon-row">
                    <Phone size={12} /> {order.phone || '-'}
                  </span>
                </div>

                <div className="cf-admin-order-side-block">
                  <strong>Shipping Address</strong>
                  {order.addressDetails ? (
                    <div className="cf-admin-cust-addr-card is-primary" style={{ marginTop: '4px' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: '4px',
                        }}
                      >
                        <span className="cf-admin-detail-label">
                          {order.addressDetails.label || 'Address'}
                        </span>
                        <Badge variant="completed" size="sm">
                          SHIPPING
                        </Badge>
                      </div>
                      <strong
                        style={{
                          fontSize: '0.86rem',
                          color: 'var(--cf-text-main)',
                          textTransform: 'none',
                          letterSpacing: 'normal',
                        }}
                      >
                        {order.addressDetails.name || order.customer}
                      </strong>
                      <p
                        style={{
                          margin: '3px 0 0',
                          fontSize: '0.8rem',
                          color: 'var(--cf-text-muted)',
                          lineHeight: 1.5,
                        }}
                      >
                        {order.addressDetails.address}
                        {order.addressDetails.landmark ? `, ${order.addressDetails.landmark}` : ''}
                        <br />
                        {order.addressDetails.city}, {order.addressDetails.state} -{' '}
                        {order.addressDetails.postalCode}
                        {order.addressDetails.phone ? ` • ${order.addressDetails.phone}` : ''}
                      </p>
                    </div>
                  ) : (
                    <span>{order.shippingAddress}</span>
                  )}
                </div>

                <div className="cf-admin-order-side-block">
                  <strong>Billing Address</strong>
                  <span>Same as shipping address</span>
                </div>
              </div>
            </Card.Body>
          </Card>
        </div>
      </div>
    </div>
  );
}
