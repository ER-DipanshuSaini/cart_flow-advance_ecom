import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Ticket,
  Search,
  Clock,
  CheckCircle2,
  MessageSquareWarning,
  Eye,
  Send,
  X,
  ExternalLink,
  Paperclip,
  Film,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  MetricCard,
  Modal,
  Select,
  Table,
  ToastContainer,
  WaveLoader,
} from '../../components/ui';
import ActivityTimeline from '../../components/common/ActivityTimeline';
import TicketAttachments from '../../components/common/TicketAttachments';
import { useToasts } from '../../hooks/useToasts';
import {
  getAdminTicketApi,
  getAdminTicketCountsApi,
  listAdminTicketsApi,
  mapCustomerTicket,
  replyAdminTicketApi,
  updateAdminTicketStatusApi,
} from '../../services/supportApi';
import {
  COMPLAINT_CATEGORIES,
  getTicketBadgeVariant,
  getTicketTimelogs,
} from '../../data/customerDefaults';
import './AdminConsole.css';

const TICKET_STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];

export default function AdminTicketsPage() {
  const navigate = useNavigate();
  const { toasts, addToast, removeToast } = useToasts(3200);

  const [tickets, setTickets] = useState([]);
  const [totalTicketsCount, setTotalTicketsCount] = useState(0);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadingCounts, setLoadingCounts] = useState(true);
  const [hasLoadedCounts, setHasLoadedCounts] = useState(false);
  const [metrics, setMetrics] = useState({
    total: 0,
    openCount: 0,
    progressCount: 0,
    resolvedCount: 0,
  });

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Active Ticket Resolution Modal
  const [activeTicket, setActiveTicket] = useState(null);
  const [ticketReply, setTicketReply] = useState('');
  const [replyAttachments, setReplyAttachments] = useState([]);
  const [savingAction, setSavingAction] = useState(false);
  const fileInputRef = useRef(null);
  const logsScrollRef = useRef(null);

  const fetchCounts = () => {
    setLoadingCounts(true);
    getAdminTicketCountsApi()
      .then((res) => {
        const d = res?.data || {};
        setMetrics({
          total: Number(d.total || 0),
          openCount: Number(d.open_count || 0),
          progressCount: Number(d.in_progress_count || 0),
          resolvedCount: Number(d.resolved_count || 0),
        });
        setHasLoadedCounts(true);
      })
      .catch(() => {})
      .finally(() => {
        setLoadingCounts(false);
      });
  };

  const fetchTickets = () => {
    setLoadingTickets(true);
    setLoadError('');
    listAdminTicketsApi({
      ...(currentPage > 1 ? { page: currentPage } : {}),
      ...(pageSize !== 10 ? { page_size: pageSize } : {}),
      status: statusFilter,
      category: categoryFilter,
      search: searchQuery.trim(),
    })
      .then((res) => {
        const rows = Array.isArray(res?.data) ? res.data : [];
        setTickets(rows.map(mapCustomerTicket).filter(Boolean));
        setTotalTicketsCount(Number(res?.meta?.count ?? rows.length));
      })
      .catch((err) => {
        setLoadError(err?.message || 'Could not load support tickets. Please try again.');
      })
      .finally(() => {
        setLoadingTickets(false);
      });
  };

  useEffect(() => {
    fetchCounts();
  }, []);

  useEffect(() => {
    fetchTickets();
  }, [currentPage, pageSize, statusFilter, categoryFilter, searchQuery]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'all' || categoryFilter !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setCurrentPage(1);
  };

  const openTicketModal = async (ticket) => {
    setActiveTicket(ticket);
    setTicketReply('');
    setReplyAttachments([]);
    if (!ticket?.dbId) return;
    try {
      const res = await getAdminTicketApi(ticket.dbId);
      if (res?.data) {
        setActiveTicket(mapCustomerTicket(res.data));
      }
    } catch {
      // Keep summary card data if detail fetch fails
    }
  };

  const closeTicketModal = () => {
    setActiveTicket(null);
    setTicketReply('');
    setReplyAttachments([]);
  };

  const handleStatusChange = async (nextStatus) => {
    if (!activeTicket?.dbId || nextStatus === (activeTicket.status || 'Open')) return;
    setSavingAction(true);
    try {
      await updateAdminTicketStatusApi(activeTicket.dbId, nextStatus);
      const detailRes = await getAdminTicketApi(activeTicket.dbId);
      if (detailRes?.data) {
        const updated = mapCustomerTicket(detailRes.data);
        setActiveTicket(updated);
        setTickets((prev) => prev.map((t) => (t.dbId === updated.dbId ? updated : t)));
      }
      fetchCounts();
      addToast('success', 'Status Updated', `${activeTicket.id} marked as ${nextStatus}.`);
    } catch (err) {
      addToast('error', 'Update Failed', err?.message || 'Could not update ticket status.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleFilesSelected = (e) => {
    const selected = Array.from(e.target.files || []);
    if (!selected.length) return;
    if (replyAttachments.length + selected.length > 4) {
      addToast('error', 'Attachment Limit', 'Maximum 4 files allowed per message.');
      e.target.value = '';
      return;
    }

    selected.forEach((file) => {
      const isImage = file.type.startsWith('image/');
      const isVideo = file.type.startsWith('video/');
      if (!isImage && !isVideo) {
        addToast('error', 'Unsupported File', `${file.name} is not an image or video.`);
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        addToast('error', 'File Too Large', `${file.name} exceeds 10 MB limit.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        setReplyAttachments((prev) => [
          ...prev,
          {
            id: `${Date.now()}-${Math.random()}`,
            file,
            url: ev.target.result,
            name: file.name,
            type: isVideo ? 'video' : 'image',
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!activeTicket?.dbId || savingAction) return;
    const trimmedReply = ticketReply.trim();
    if (!trimmedReply && replyAttachments.length === 0) return;

    setSavingAction(true);
    try {
      await replyAdminTicketApi(activeTicket.dbId, {
        body: trimmedReply || 'Shared supporting media attachment.',
        attachments: replyAttachments,
      });
      const detailRes = await getAdminTicketApi(activeTicket.dbId);
      if (detailRes?.data) {
        const updated = mapCustomerTicket(detailRes.data);
        setActiveTicket(updated);
        setTickets((prev) => prev.map((t) => (t.dbId === updated.dbId ? updated : t)));
      }
      fetchCounts();
      setTicketReply('');
      setReplyAttachments([]);
      addToast('success', 'Reply Sent', `Message added to ${activeTicket.id}.`);
    } catch (err) {
      addToast('error', 'Reply Failed', err?.message || 'Could not send reply.');
    } finally {
      setSavingAction(false);
    }
  };

  const columns = [
    {
      key: 'srNo',
      label: 'Sr. No.',
      width: '70px',
      render: (_, __, rowIndex) => (
        <span className="cf-admin-inv-sub" style={{ fontWeight: 600 }}>
          {(currentPage - 1) * pageSize + rowIndex + 1}
        </span>
      ),
    },
    {
      key: 'id',
      label: 'Ticket & Order',
      render: (val, row) => (
        <div className="cf-admin-inv-price-col" style={{ alignItems: 'flex-start' }}>
          <Badge variant="mono">{val}</Badge>
          {row.orderId && (
            <span className="cf-admin-inv-reviews" style={{ fontFamily: 'var(--cf-font-mono)' }}>
              Order: {row.orderId}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'customerName',
      label: 'Customer',
      render: (val, row) => (
        <div>
          <span style={{ fontWeight: 600, color: 'var(--cf-text-main)' }}>{val}</span>
          <div style={{ fontSize: '0.72rem', color: 'var(--cf-text-dim)' }}>{row.createdAt}</div>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Issue & Summary',
      render: (val, row) => (
        <div style={{ maxWidth: '300px' }}>
          <div style={{ fontWeight: 600, color: 'var(--cf-text-main)', fontSize: '0.82rem' }}>
            {val}
          </div>
          <div
            style={{
              fontSize: '0.74rem',
              color: 'var(--cf-text-muted)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {row.description}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => {
        const s = val || 'Open';
        return (
          <Badge dot variant={getTicketBadgeVariant(s)}>
            {s}
          </Badge>
        );
      },
    },
    {
      key: 'actions',
      label: 'Action',
      align: 'right',
      render: (_, row) => (
        <div
          style={{ display: 'flex', justifyContent: 'flex-end' }}
          onClick={(e) => e.stopPropagation()}
        >
          <Button size="sm" variant="outline" icon={Eye} onClick={() => openTicketModal(row)}>
            Manage
          </Button>
        </div>
      ),
    },
  ];

  const activeTicketId = activeTicket?.id;
  const activeLogs = activeTicket ? getTicketTimelogs(activeTicket) : [];

  useEffect(() => {
    if (!activeTicketId || !logsScrollRef.current) return;
    const el = logsScrollRef.current;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [activeTicketId, activeLogs.length]);

  const activeTimelineItems = activeLogs.map((log, idx) => {
    const prevStatus = idx > 0 ? activeLogs[idx - 1].status : null;
    const tone = getTicketBadgeVariant(log.status || activeTicket?.status);
    const showStatus = log.status && log.status !== prevStatus;
    return {
      id: log.id,
      title: log.actor,
      tone,
      badgeText: showStatus ? log.status : null,
      badgeVariant: tone,
      timestamp: log.timestamp,
      description: log.message,
      extra: <TicketAttachments attachments={log.attachments} />,
    };
  });

  return (
    <div className="cf-admin-content-inner">
      <ToastContainer toasts={toasts} onClose={removeToast} />

      <div className="cf-bo-page-header">
        <div>
          <h1 className="cf-bo-page-title">Support Tickets</h1>
        </div>
      </div>

      {/* 4 Ticket KPI Cards */}
      <div className="cf-bo-kpi-grid">
        <MetricCard
          title="Total Tickets"
          value={metrics.total}
          subtext="All customer complaints"
          icon={Ticket}
          loading={loadingCounts && !hasLoadedCounts}
        />
        <MetricCard
          title="Open"
          value={metrics.openCount}
          subtext="Awaiting first response"
          icon={MessageSquareWarning}
          loading={loadingCounts && !hasLoadedCounts}
        />
        <MetricCard
          title="In Progress"
          value={metrics.progressCount}
          subtext="Under active review"
          icon={Clock}
          loading={loadingCounts && !hasLoadedCounts}
        />
        <MetricCard
          title="Resolved"
          value={metrics.resolvedCount}
          subtext="Completed & closed"
          icon={CheckCircle2}
          loading={loadingCounts && !hasLoadedCounts}
        />
      </div>

      <Card>
        <Card.Header
          title="Complaints & Tickets Queue"
          subtitle={`${totalTicketsCount} ticket(s)`}
          action={
            hasActiveFilters && (
              <Button size="sm" variant="outline" icon={X} onClick={clearFilters}>
                Clear Filters
              </Button>
            )
          }
        />

        <div className="cf-admin-filter-toolbar">
          <div className="cf-admin-search-wrap">
            <Input
              placeholder="Search Ticket ID, Order ID, customer, issue..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              icon={Search}
            />
          </div>
          <div className="cf-admin-filter-selects">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Statuses' },
                ...TICKET_STATUSES.map((s) => ({ value: s, label: s })),
              ]}
            />
            <Select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Categories' },
                ...COMPLAINT_CATEGORIES.map((c) => ({ value: c, label: c })),
              ]}
            />
          </div>
        </div>

        <Card.Body style={{ padding: 0 }}>
          {loadingTickets ? (
            <div style={{ padding: '3rem 1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem', color: 'var(--cf-text-muted)' }}>
              <WaveLoader size="md" variant="primary" />
              <span style={{ fontSize: '0.86rem', fontWeight: 500 }}>Loading support tickets...</span>
            </div>
          ) : loadError ? (
            <div style={{ padding: '2.5rem 1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--cf-text-muted)' }}>{loadError}</span>
              <Button size="sm" variant="primary" onClick={fetchTickets}>Retry</Button>
            </div>
          ) : (
            <Table
              className="is-embedded"
              columns={columns}
              data={tickets}
              keyField="dbId"
              onRowClick={openTicketModal}
              emptyMessage="No support tickets match your current filters."
              pagination={{
                currentPage,
                pageSize,
                totalItems: totalTicketsCount,
                pageSizeOptions: [10, 20, 50, 100],
                onPageChange: setCurrentPage,
                onPageSizeChange: (newSize) => {
                  setPageSize(newSize);
                  setCurrentPage(1);
                },
              }}
            />
          )}
        </Card.Body>
      </Card>

      {/* Ticket Resolution Modal (Wider 2-Column Layout) */}
      <Modal
        isOpen={Boolean(activeTicket)}
        onClose={closeTicketModal}
        icon={Ticket}
        title={
          activeTicket ? (
            <span className="cf-admin-ticket-modal-title">
              <span>
                {activeTicket.id} • {activeTicket.category}
              </span>
              <Badge dot size="sm" variant={getTicketBadgeVariant(activeTicket.status || 'Open')}>
                {activeTicket.status || 'Open'}
              </Badge>
            </span>
          ) : (
            'Ticket Details'
          )
        }
        subtitle={activeTicket ? activeTicket.description : ''}
        maxWidth="980px"
      >
        {activeTicket && (
          <div className="cf-admin-ticket-2col">
            {/* LEFT COLUMN: Scrollable Time Logs */}
            <div className="cf-admin-ticket-left">
              <div className="cf-admin-ticket-logs-head">
                <Clock size={14} />
                <span>Time Logs ({activeLogs.length})</span>
              </div>

              <div ref={logsScrollRef} className="cf-admin-ticket-logs-scroll">
                <ActivityTimeline items={activeTimelineItems} emptyText="No updates logged yet." />
              </div>
            </div>

            {/* RIGHT COLUMN: Metadata + Status + Follow-up Box */}
            <div className="cf-admin-ticket-right">
              <div className="cf-admin-ticket-info-card">
                <div className="cf-admin-ticket-info-row">
                  <span>Customer</span>
                  <button
                    type="button"
                    className="cf-admin-order-customer-link"
                    onClick={() => {
                      closeTicketModal();
                      navigate(`/admin/customers/${activeTicket.customerId}`);
                    }}
                  >
                    <span>{activeTicket.customerName}</span>
                    <ExternalLink size={12} />
                  </button>
                </div>
                <div className="cf-admin-ticket-info-row">
                  <span>Order</span>
                  {activeTicket.orderDbId ? (
                    <button
                      type="button"
                      className="cf-admin-order-customer-link"
                      onClick={() => {
                        closeTicketModal();
                        navigate(`/admin/orders/${activeTicket.orderDbId}`);
                      }}
                    >
                      <span>#{activeTicket.orderId}</span>
                      <ExternalLink size={12} />
                    </button>
                  ) : (
                    <strong>{activeTicket.orderId || '-'}</strong>
                  )}
                </div>
                <div className="cf-admin-ticket-info-row">
                  <span>Item</span>
                  <strong>{activeTicket.affectedItem || 'Entire Order'}</strong>
                </div>
                <div className="cf-admin-ticket-info-row">
                  <span>Raised</span>
                  <strong>{activeTicket.createdAt || '-'}</strong>
                </div>
                <div className="cf-admin-ticket-info-row">
                  <span>Status</span>
                  <div style={{ width: '138px' }}>
                    <Select
                      value={activeTicket.status || 'Open'}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      options={TICKET_STATUSES.map((s) => ({ value: s, label: s }))}
                    />
                  </div>
                </div>
              </div>

              <form onSubmit={handleSendReply} className="cf-admin-ticket-followup-card">
                <span className="cf-admin-ticket-followup-title">Follow-up</span>

                {replyAttachments.length > 0 && (
                  <div className="cf-admin-chat-previews">
                    {replyAttachments.map((att) => (
                      <div key={att.id} className="cf-admin-chat-preview-chip">
                        {att.type === 'video' ? (
                          <span className="cf-admin-chat-preview-thumb is-video">
                            <Film size={14} />
                          </span>
                        ) : (
                          <img
                            src={att.url}
                            alt={att.name}
                            className="cf-admin-chat-preview-thumb"
                          />
                        )}
                        <span className="cf-admin-chat-preview-name">{att.name}</span>
                        <button
                          type="button"
                          className="cf-admin-chat-preview-remove"
                          onClick={() =>
                            setReplyAttachments((prev) => prev.filter((item) => item.id !== att.id))
                          }
                          title="Remove attachment"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <textarea
                  rows={3}
                  placeholder="Write a reply..."
                  value={ticketReply}
                  onChange={(e) => setTicketReply(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendReply(e);
                    }
                  }}
                  className="cf-admin-ticket-followup-textarea"
                />

                <div className="cf-admin-ticket-followup-foot">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    onChange={handleFilesSelected}
                    style={{ display: 'none' }}
                  />
                  <button
                    type="button"
                    className="cf-admin-chat-attach-btn"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Paperclip size={14} />
                    <span>Attach ({replyAttachments.length}/4)</span>
                  </button>
                  <Button
                    type="submit"
                    size="sm"
                    variant="primary"
                    icon={Send}
                    disabled={!ticketReply.trim() && replyAttachments.length === 0}
                  >
                    Send Reply
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
