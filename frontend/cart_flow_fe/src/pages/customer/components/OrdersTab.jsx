import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package,
  Truck,
  Check,
  Star,
  ShoppingBag,
  Receipt,
  MessageSquareWarning,
  XCircle,
  Ticket,
  AlertCircle,
  RotateCcw
} from 'lucide-react';
import { Button, Badge, Pagination, WaveLoader } from '../../../components/ui';
import { StarRatingDisplay } from '../../../components/ui/Reviews/ProductReviews';
import EmptyState from '../../../components/common/EmptyState';
import VariantCapsules from '../../../components/common/VariantCapsules';
import { usePaginatedList } from '../../../hooks/usePaginatedList';
import { getOrderBadgeVariant, getTicketBadgeVariant } from '../../../data/customerDefaults';

const ORDERS_PER_PAGE = 3;

const FULFILLMENT_STAGES = [
  { step: 1, label: 'Order Confirmed' },
  { step: 2, label: 'Package' },
  { step: 3, label: 'Dispatch' },
  { step: 4, label: 'Delivered' },
];

const RETURN_STAGES = [
  { step: 4, label: 'Delivered' },
  { step: 5, label: 'Return Initiated' },
  { step: 6, label: 'Return Pickup' },
  { step: 7, label: 'Return Complete' },
];

export default function OrdersTab({
  orders,
  loading = false,
  error = '',
  onRetry,
  complaints,
  getItemReview,
  onOpenProduct,
  onOpenReview,
  onViewReview,
  onOpenComplaint,
  onOpenTicket,
  onViewReceipt,
  onCancelOrder,
  onBuyAgain,
}) {
  const navigate = useNavigate();
  const { page, setPage, pageSize, totalItems, paginatedItems } = usePaginatedList(
    orders,
    ORDERS_PER_PAGE
  );

  return (
    <div className="cf-cust-tab-panel">
      <div className="cf-panel-header">
        <div>
          <h2 className="cf-panel-title">My Orders</h2>
          <p className="cf-panel-subtitle">Track orders, download receipts, or get help.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate('/shop')}>
          Shop More
        </Button>
      </div>

      {loading ? (
        <div style={{ padding: '3.5rem 1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem', color: 'var(--cf-text-muted)' }}>
          <WaveLoader size="md" variant="primary" />
          <span style={{ fontSize: '0.86rem', fontWeight: 500 }}>Loading your orders...</span>
        </div>
      ) : error ? (
        <EmptyState
          icon={AlertCircle}
          title="Could Not Load Orders"
          description={error}
          actionLabel="Retry"
          onAction={onRetry}
        />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No orders yet"
          description="Your placed orders will appear here."
          actionLabel="Explore Store"
          onAction={() => navigate('/shop')}
        />
      ) : (
        <>
          <div className="cf-orders-cards-list">
            {paginatedItems.map((order) => {
              const orderTickets = complaints.filter((t) => t.orderId === order.id);

              return (
                <div key={order.id} className="cf-order-box-card">
                  {/* Top Bar */}
                  <div className="cf-order-box-header">
                    <div className="cf-order-id-meta">
                      <span className="cf-order-ref">{order.id}</span>
                      <span className="cf-order-date">
                        {order.date}
                        {order.gatewayResponse?.gateway ? ` • ${order.gatewayResponse.gateway}` : ''}
                      </span>
                    </div>

                    <div className="cf-order-status-group">
                      <span className="cf-order-amount">
                        ₹{Number(order.total).toLocaleString('en-IN')}
                      </span>
                      <Badge variant={getOrderBadgeVariant(order.status)} dot>
                        {order.status}
                      </Badge>
                    </div>
                  </div>

                  {/* Fulfillment / Return Tracker */}
                  <div className="cf-order-timeline-box">
                    {(() => {
                      const isCancelled = order.status === 'Cancelled';
                      const isReturn = ['Return Initiated', 'Return Pickup', 'Return Complete'].includes(order.status);
                      const stageLimit = order.currentStage || 1;
                      const stepsToShow = isCancelled
                        ? [
                            ...FULFILLMENT_STAGES.filter((s) => s.step <= stageLimit),
                            { step: 'cancelled', label: 'Cancelled', isCancelled: true },
                          ]
                        : isReturn
                          ? RETURN_STAGES
                          : FULFILLMENT_STAGES;

                      return (
                        <div className="cf-timeline-steps">
                          {stepsToShow.map((s) => {
                            if (s.isCancelled) {
                              return (
                                <div key="cancelled" className="cf-timeline-node is-cancelled">
                                  <div className="cf-timeline-circle">
                                    <XCircle size={12} />
                                  </div>
                                  <span className="cf-timeline-label">{s.label}</span>
                                </div>
                              );
                            }

                            const isDone = stageLimit >= s.step;
                            const isCurrent = !isCancelled && stageLimit === s.step;
                            const returnToneClass =
                              isReturn && s.step >= 5
                                ? isDone
                                  ? order.status === 'Return Complete' && s.step === 7
                                    ? 'is-done'
                                    : 'is-return-active'
                                  : ''
                                : isDone
                                  ? 'is-done'
                                  : '';

                            return (
                              <div
                                key={s.step}
                                className={`cf-timeline-node ${returnToneClass} ${
                                  isCurrent ? 'is-current' : ''
                                }`}
                              >
                                <div className="cf-timeline-circle">
                                  {isDone ? <Check size={12} /> : s.step}
                                </div>
                                <span className="cf-timeline-label">{s.label}</span>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}

                    <div className="cf-timeline-courier-line">
                      {order.status === 'Cancelled' ? (
                        <>
                          <XCircle size={15} color="var(--cf-accent-danger, #ef4444)" />
                          <span>
                            Order Cancelled
                            {order.cancelReason ? ` • ${order.cancelReason}` : ''}
                          </span>
                        </>
                      ) : ['Return Initiated', 'Return Pickup', 'Return Complete'].includes(order.status) ? (
                        <>
                          <RotateCcw
                            size={15}
                            color={
                              order.status === 'Return Complete'
                                ? 'var(--cf-accent-primary)'
                                : 'var(--cf-accent-warning, #d97706)'
                            }
                          />
                          <span>{order.courier}</span>
                        </>
                      ) : (
                        <>
                          <Truck size={15} color="var(--cf-accent-primary)" />
                          <span>{order.courier}</span>
                          {order.estimatedDelivery && (
                            <span className="cf-est-arrival">
                              • ETA: <strong>{order.estimatedDelivery}</strong>
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Items Breakdown */}
                  <div className="cf-order-items-grid">
                    {order.items.map((item, idx) => {
                      const itemReview = item.userReview || getItemReview?.(order.id, item.id) || null;
                      const itemColor = item.color || '';
                      const itemColorHex = item.colorHex || '';
                      return (
                        <div
                          key={idx}
                          className="cf-order-item-row cf-clickable-product-row"
                          onClick={() => onOpenProduct(item.id)}
                          title="View product"
                        >
                          <img src={item.image} alt={item.title} className="cf-order-thumb" />
                          <div className="cf-order-item-info">
                            <h4 className="cf-order-item-title">{item.title}</h4>
                            <VariantCapsules
                              size={item.size}
                              color={itemColor}
                              colorHex={itemColorHex}
                            />
                          </div>
                          <div className="cf-order-item-price-col">
                            <span>
                              ₹{Number(item.price).toLocaleString('en-IN')} × {item.qty}
                            </span>
                            <strong>
                              ₹{(Number(item.price) * Number(item.qty)).toLocaleString('en-IN')}
                            </strong>
                          </div>
                          <div
                            className="cf-order-item-actions"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {order.status === 'Delivered' &&
                              (itemReview ? (
                                <button
                                  type="button"
                                  className="cf-order-rated-btn"
                                  onClick={() => onViewReview(item.id)}
                                  title="View your review on product page"
                                >
                                  <StarRatingDisplay rating={Number(itemReview.rating)} size={13} />
                                  <span className="cf-order-rated-val">
                                    {Number(itemReview.rating).toFixed(1)}
                                  </span>
                                </button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  icon={Star}
                                  onClick={() => onOpenReview(order.id, item)}
                                >
                                  Write Review
                                </Button>
                              ))}
                            <Button
                              size="sm"
                              variant="outline"
                              icon={ShoppingBag}
                              onClick={() => onBuyAgain(item, idx)}
                            >
                              Buy Again
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Footer Actions & Compact Linked Ticket Chip */}
                  <div className="cf-order-footer-bar">
                    <div className="cf-order-ticket-inline-list">
                      {orderTickets.length > 0 ? (
                        orderTickets.map((ticket) => {
                          const ticketTone = getTicketBadgeVariant(ticket.status);
                          return (
                            <button
                              key={ticket.id}
                              type="button"
                              className={`cf-order-ticket-chip is-${ticketTone}`}
                              onClick={() => onOpenTicket(ticket.id)}
                              title="View ticket details & timelog"
                            >
                              <Ticket size={13} />
                              <span className="cf-ticket-chip-id">{ticket.id}</span>
                              <Badge variant={ticketTone} size="sm" dot>
                                {ticket.status}
                              </Badge>
                            </button>
                          );
                        })
                      ) : (
                        <span className="cf-return-window-notice">
                          {order.status === 'Cancelled'
                            ? `Cancelled${order.cancelReason ? ` • ${order.cancelReason}` : ''}`
                            : '7-day return eligible'}
                        </span>
                      )}
                    </div>

                    <div className="cf-order-footer-actions">
                      <Button
                        size="sm"
                        variant="outline"
                        icon={Receipt}
                        onClick={() => onViewReceipt(order)}
                      >
                        Receipt
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={MessageSquareWarning}
                        onClick={() => onOpenComplaint(order)}
                      >
                        Raise Complaint
                      </Button>
                      {order.status !== 'Delivered' && order.status !== 'Cancelled' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={XCircle}
                          onClick={() => onCancelOrder(order)}
                        >
                          Cancel Order
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="cf-cust-pagination-wrap">
            <Pagination
              currentPage={page}
              pageSize={pageSize}
              totalItems={totalItems}
              onPageChange={setPage}
            />
          </div>
        </>
      )}
    </div>
  );
}
