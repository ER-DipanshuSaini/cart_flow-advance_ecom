import React, { useEffect, useMemo, useRef, useState } from 'react';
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
} from '../../components/ui';
import ActivityTimeline from '../../components/common/ActivityTimeline';
import TicketAttachments from '../../components/common/TicketAttachments';
import { useToasts } from '../../hooks/useToasts';
import {
  loadAdminCustomers,
  saveAdminCustomers,
  syncUpdatedCustomerToStore,
} from '../../data/adminCustomers';
import { loadAdminOrders } from '../../data/adminOrders';
import {
  COMPLAINT_CATEGORIES,
  formatDateTime,
  getTicketBadgeVariant,
  getTicketTimelogs,
} from '../../data/customerDefaults';
import './AdminConsole.css';

const TICKET_STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];

export default function AdminTicketsPage() {
  const navigate = useNavigate();
  const { toasts, addToast, removeToast } = useToasts(3200);

  const [customers, setCustomers] = useState(loadAdminCustomers);
  const [adminOrders] = useState(loadAdminOrders);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Active Ticket Resolution Modal
  const [selectedTicketRef, setSelectedTicketRef] = useState(null);
  const [ticketReply, setTicketReply] = useState('');
  const [replyAttachments, setReplyAttachments] = useState([]);
  const fileInputRef = useRef(null);
  const logsScrollRef = useRef(null);

  // Flatten all customer tickets into a unified queue
  const allTickets = useMemo(() => {
    const rows = [];
    customers.forEach((cust) => {
      (cust.tickets || []).forEach((t) => {
        rows.push({
          ...t,
          customerId: cust.id,
          customerName: cust.name,
          customerEmail: cust.email,
        });
      });
    });
    return rows.sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime() || 0;
      const tb = new Date(b.createdAt || 0).getTime() || 0;
      return tb - ta;
    });
  }, [customers]);

  const metrics = useMemo(() => {
    const openCount = allTickets.filter((t) => (t.status || 'Open') === 'Open').length;
    const progressCount = allTickets.filter((t) => t.status === 'In Progress').length;
    const resolvedCount = allTickets.filter(
      (t) => t.status === 'Resolved' || t.status === 'Closed'
    ).length;
    return {
      total: allTickets.length,
      openCount,
      progressCount,
      resolvedCount,
    };
  }, [allTickets]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'all' || categoryFilter !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setCurrentPage(1);
  };

  const filteredTickets = useMemo(() => {
    return allTickets.filter((t) => {
      if (statusFilter !== 'all' && (t.status || 'Open') !== statusFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          String(t.id || '').toLowerCase().includes(q) ||
          String(t.orderId || '').toLowerCase().includes(q) ||
          String(t.customerName || '').toLowerCase().includes(q) ||
          String(t.category || '').toLowerCase().includes(q) ||
          String(t.description || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allTickets, searchQuery, statusFilter, categoryFilter]);

  const paginatedTickets = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTickets.slice(start, start + pageSize);
  }, [filteredTickets, currentPage, pageSize]);

  const activeTicket = useMemo(() => {
    if (!selectedTicketRef) return null;
    return (
      allTickets.find(
        (t) => t.id === selectedTicketRef.id && t.customerId === selectedTicketRef.customerId
      ) || null
    );
  }, [allTickets, selectedTicketRef]);

  const matchedOrderForActive = useMemo(() => {
    if (!activeTicket?.orderId) return null;
    const raw = String(activeTicket.orderId).replace(/^CF-/i, 'ORD-');
    return (
      adminOrders.find(
        (o) =>
          String(o.id).toLowerCase() === String(activeTicket.orderId).toLowerCase() ||
          String(o.id).toLowerCase() === raw.toLowerCase()
      ) || null
    );
  }, [adminOrders, activeTicket]);

  const openTicketModal = (ticket) => {
    setSelectedTicketRef({ id: ticket.id, customerId: ticket.customerId });
    setTicketReply('');
    setReplyAttachments([]);
  };

  const closeTicketModal = () => {
    setSelectedTicketRef(null);
    setTicketReply('');
    setReplyAttachments([]);
  };

  const commitTicketLog = (nextStatus, message, attachments = []) => {
    if (!activeTicket) return;
    const timestamp = formatDateTime();
    const newLog = {
      id: `log-adm-${Date.now()}`,
      status: nextStatus,
      actor: 'CartFlow Support (Admin)',
      message,
      timestamp,
      attachments,
    };

    let updatedCustRecord = null;
    const nextCustomers = customers.map((cust) => {
      if (cust.id !== activeTicket.customerId) return cust;
      const existingLogs = getTicketTimelogs(activeTicket);
      const updatedTickets = (cust.tickets || []).map((t) =>
        t.id === activeTicket.id
          ? {
            ...t,
            status: nextStatus,
            timelogs: [...existingLogs, newLog],
          }
          : t
      );
      updatedCustRecord = {
        ...cust,
        tickets: updatedTickets,
        activity: [
          {
            id: `act-tkt-${Date.now()}`,
            title: `Ticket ${activeTicket.id} Updated (${nextStatus})`,
            description: newLog.message,
            timestamp,
            tone: 'ticket',
          },
          ...(cust.activity || []),
        ],
      };
      return updatedCustRecord;
    });

    setCustomers(nextCustomers);
    saveAdminCustomers(nextCustomers);
    if (updatedCustRecord) {
      syncUpdatedCustomerToStore(updatedCustRecord);
    }
  };

  const handleStatusChange = (nextStatus) => {
    if (!activeTicket || nextStatus === (activeTicket.status || 'Open')) return;
    commitTicketLog(nextStatus, `Ticket status updated to ${nextStatus}.`, []);
    addToast('success', 'Status Updated', `${activeTicket.id} marked as ${nextStatus}.`);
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

  const handleSendReply = (e) => {
    e.preventDefault();
    if (!activeTicket) return;
    const trimmedReply = ticketReply.trim();
    if (!trimmedReply && replyAttachments.length === 0) return;

    const currentStatus = activeTicket.status || 'Open';
    commitTicketLog(
      currentStatus,
      trimmedReply || 'Shared supporting media attachment.',
      replyAttachments
    );
    setTicketReply('');
    setReplyAttachments([]);
    addToast('success', 'Reply Sent', `Message added to ${activeTicket.id}.`);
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
        />
        <MetricCard
          title="Open"
          value={metrics.openCount}
          subtext="Awaiting first response"
          icon={MessageSquareWarning}
        />
        <MetricCard
          title="In Progress"
          value={metrics.progressCount}
          subtext="Under active review"
          icon={Clock}
        />
        <MetricCard
          title="Resolved"
          value={metrics.resolvedCount}
          subtext="Completed & closed"
          icon={CheckCircle2}
        />
      </div>

      <Card>
        <Card.Header
          title="Complaints & Tickets Queue"
          subtitle={`${filteredTickets.length} ticket(s)`}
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
          <Table
            className="is-embedded"
            columns={columns}
            data={paginatedTickets}
            keyField="id"
            onRowClick={openTicketModal}
            emptyMessage="No support tickets match your current filters."
            pagination={{
              currentPage,
              pageSize,
              totalItems: filteredTickets.length,
              pageSizeOptions: [10, 20, 50, 100],
              onPageChange: setCurrentPage,
              onPageSizeChange: (newSize) => {
                setPageSize(newSize);
                setCurrentPage(1);
              },
            }}
          />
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
                  {matchedOrderForActive ? (
                    <button
                      type="button"
                      className="cf-admin-order-customer-link"
                      onClick={() => {
                        closeTicketModal();
                        navigate(`/admin/orders/${matchedOrderForActive.id}`);
                      }}
                    >
                      <span>#{matchedOrderForActive.id}</span>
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
