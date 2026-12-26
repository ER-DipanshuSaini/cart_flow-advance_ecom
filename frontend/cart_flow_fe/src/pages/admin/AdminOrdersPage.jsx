import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Search,
  Truck,
  Clock,
  Eye,
  X,
  PackageCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Badge,
  Button,
  Card,
  Input,
  MetricCard,
  Select,
  Table,
  WaveLoader,
} from '../../components/ui';
import RangePills from '../../components/common/RangePills';
import {
  ORDER_STATUSES,
  getOrderStatusMeta,
} from '../../data/adminOrders';
import { listAdminOrdersApi, mapAdminOrder } from '../../services/ordersApi';
import './AdminConsole.css';

export default function AdminOrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [trendRange, setTrendRange] = useState('All');

  const fetchOrders = () => {
    setLoadingOrders(true);
    setLoadError('');
    listAdminOrdersApi({ page_size: 10 })
      .then((res) => {
        const rows = Array.isArray(res?.data) ? res.data : [];
        setOrders(rows.map(mapAdminOrder).filter(Boolean));
      })
      .catch((err) => {
        setLoadError(err?.message || 'Could not load orders. Please try again.');
      })
      .finally(() => {
        setLoadingOrders(false);
      });
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const metrics = useMemo(() => {
    const pendingCount = orders.filter(
      (o) => o.status === 'Confirmed' || o.status === 'Package'
    ).length;
    const transitCount = orders.filter((o) => o.status === 'Dispatch').length;
    const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;
    const grossTotal = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + Number(o.total || 0), 0);
    return {
      total: orders.length,
      pendingCount,
      transitCount,
      deliveredCount,
      grossTotal,
    };
  }, [orders]);

  const chartData = useMemo(() => {
    const rangeDaysMap = { '7D': 7, '1M': 30, '6M': 180, '1Y': 365 };
    const refTime = Math.max(
      ...orders.map((o) => new Date(String(o.date || '').split(',')[0]).getTime() || 0),
      0
    );

    const filterByRange = (rangeKey) => {
      const days = rangeDaysMap[rangeKey] || null;
      if (!days) return orders;
      return orders.filter((o) => {
        const t = new Date(String(o.date || '').split(',')[0]).getTime();
        return !t || refTime - t <= days * 24 * 60 * 60 * 1000;
      });
    };

    const trendOrders = filterByRange(trendRange);
    const useMonthly = trendRange === '6M' || trendRange === '1Y' || trendRange === 'All';
    const byDate = {};
    trendOrders.forEach((o) => {
      const rawDate = String(o.date || '').split(',')[0].trim();
      const parsed = new Date(rawDate);
      const label =
        useMonthly && !Number.isNaN(parsed.getTime())
          ? parsed.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
          : rawDate || 'Recent';
      const sortTime =
        useMonthly && !Number.isNaN(parsed.getTime())
          ? new Date(parsed.getFullYear(), parsed.getMonth(), 1).getTime()
          : parsed.getTime() || 0;

      if (!byDate[label]) {
        byDate[label] = { label, sortTime, value: 0, count: 0 };
      }
      if (o.status !== 'Cancelled') {
        byDate[label].value += Number(o.total || 0);
      }
      byDate[label].count += 1;
    });

    const dailySeries = Object.values(byDate).sort((a, b) => a.sortTime - b.sortTime);

    return {
      dailySeries,
    };
  }, [orders, trendRange]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'all' || paymentFilter !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setPaymentFilter('all');
    setCurrentPage(1);
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      const payStatus = o.paymentStatus || 'Paid';
      if (paymentFilter !== 'all' && payStatus !== paymentFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          o.id.toLowerCase().includes(q) ||
          (o.waybill || '').toLowerCase().includes(q) ||
          o.customer.toLowerCase().includes(q) ||
          o.itemsSummary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, searchQuery, statusFilter, paymentFilter]);

  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, currentPage, pageSize]);

  const columns = [
    {
      key: 'srNo',
      label: 'Sr. No.',
      width: '64px',
      render: (_, __, rowIndex) => (
        <span className="cf-admin-inv-sub" style={{ fontWeight: 600 }}>
          {(currentPage - 1) * pageSize + rowIndex + 1}
        </span>
      ),
    },
    {
      key: 'id',
      label: 'Order & Tracking',
      render: (val, row) => (
        <div className="cf-admin-inv-price-col" style={{ alignItems: 'flex-start' }}>
          <Badge variant="mono">#{val}</Badge>
          <span className="cf-admin-inv-reviews" style={{ fontFamily: 'var(--cf-font-mono)' }}>
            {row.waybill || 'Tracking pending'}
          </span>
        </div>
      ),
    },
    {
      key: 'customer',
      label: 'Customer',
      render: (val, row) => {
        const cityState = row.addressDetails?.city
          ? `${row.addressDetails.city}${row.addressDetails.state ? `, ${row.addressDetails.state}` : ''}`
          : '';
        return (
          <div>
            <span style={{ fontWeight: 600, color: 'var(--cf-text-main)' }}>{val}</span>
            <div style={{ fontSize: '0.72rem', color: 'var(--cf-text-dim)' }}>
              {cityState ? `${cityState} • ` : ''}
              {String(row.date || '').split(',')[0]}
            </div>
          </div>
        );
      },
    },
    {
      key: 'itemsSummary',
      label: 'Items',
      render: (val, row) => {
        const qtyTotal = Number(row.itemCount ?? (row.itemsList || []).reduce((s, i) => s + Number(i.qty || 1), 0)) || 1;
        return (
          <div style={{ maxWidth: '250px' }}>
            <div
              style={{
                color: 'var(--cf-text-main)',
                fontSize: '0.82rem',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
              title={val}
            >
              {val}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--cf-text-dim)' }}>
              {qtyTotal} {qtyTotal === 1 ? 'item' : 'items'}
            </div>
          </div>
        );
      },
    },
    {
      key: 'total',
      label: 'Amount',
      align: 'right',
      render: (val, row) => {
        const isCod =
          String(row.payment || '').toLowerCase().includes('cash') ||
          String(row.paymentStatus || '').toLowerCase().includes('cod');
        return (
          <div>
            <strong style={{ fontSize: '0.84rem', color: 'var(--cf-text-main)' }}>
              ₹{Number(val).toLocaleString('en-IN')}
            </strong>
            <div style={{ fontSize: '0.71rem', color: 'var(--cf-text-dim)' }}>
              {isCod ? 'COD' : 'Online'}
            </div>
          </div>
        );
      },
    },
    {
      key: 'paymentStatus',
      label: 'Payment',
      align: 'center',
      render: (val) => {
        const payStatus = val || 'Paid';
        return (
          <Badge dot size="sm" variant={payStatus === 'Paid' ? 'completed' : 'warning'}>
            {payStatus}
          </Badge>
        );
      },
    },
    {
      key: 'status',
      label: 'Order Status',
      align: 'center',
      render: (val) => {
        const meta = getOrderStatusMeta(val);
        return (
          <Badge dot variant={meta.variant}>
            {meta.label}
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
          <Button
            size="sm"
            variant="outline"
            icon={Eye}
            onClick={() => navigate(`/admin/orders/${row.dbId}`)}
          >
            View
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="cf-admin-content-inner">
      <div className="cf-bo-page-header">
        <div>
          <h1 className="cf-bo-page-title">Orders & Fulfillment</h1>
        </div>
      </div>

      {/* 1. Full-Width Order Value BarChart */}
      <div style={{ marginBottom: '1.15rem' }}>
        <Card>
          <Card.Body>
            <div className="cf-admin-chart-inline-head">
              <h3 className="cf-admin-chart-inline-title">Order Value</h3>
              <RangePills value={trendRange} onChange={setTrendRange} />
            </div>
            <div className="cf-admin-recharts-box">
              <ResponsiveContainer width="100%" height={255}>
                <BarChart
                  data={chartData.dailySeries}
                  margin={{ top: 10, right: 12, left: -12, bottom: -4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--cf-border-subtle)"
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: 'var(--cf-text-muted)' }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: 'var(--cf-text-dim)' }}
                    tickFormatter={(v) => `₹${Math.round(v / 100) / 10}k`}
                  />
                  <Tooltip
                    cursor={false}
                    formatter={(value, _name, item) => [
                      `₹${Number(value).toLocaleString('en-IN')} (${item?.payload?.count || 0} orders)`,
                      'Order Value',
                    ]}
                    contentStyle={{
                      backgroundColor: 'var(--cf-bg-surface)',
                      border: '1px solid var(--cf-border-subtle)',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="value"
                    fill="var(--cf-accent-primary)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card.Body>
        </Card>
      </div>

      {/* 2. 4 Unified Order KPI Cards */}
      <div className="cf-bo-kpi-grid">
        <MetricCard
          title="Total Orders"
          value={metrics.total}
          subtext={`₹${metrics.grossTotal.toLocaleString('en-IN')} gross value`}
          icon={ShoppingBag}
        />
        <MetricCard
          title="Pending Dispatch"
          value={metrics.pendingCount}
          subtext="Confirmed & packed"
          icon={Clock}
        />
        <MetricCard
          title="Dispatched"
          value={metrics.transitCount}
          subtext="Out with CartFlow fleet"
          icon={Truck}
        />
        <MetricCard
          title="Delivered"
          value={metrics.deliveredCount}
          subtext="Completed fulfillments"
          icon={PackageCheck}
        />
      </div>

      <Card>
        <Card.Header
          title="Orders"
          subtitle={`${filteredOrders.length} orders`}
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
              placeholder="Search Order ID, Tracking ID, customer, item..."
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
                { value: 'all', label: 'All Order Statuses' },
                ...ORDER_STATUSES.map((s) => ({ value: s.value, label: s.label })),
              ]}
            />
            <Select
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Payments' },
                { value: 'Paid', label: 'Paid' },
                { value: 'Pending', label: 'Pending' },
                { value: 'Refunded', label: 'Refunded' },
              ]}
            />
          </div>
        </div>

        <Card.Body style={{ padding: 0 }}>
          {loadingOrders ? (
            <div style={{ padding: '3rem 1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem', color: 'var(--cf-text-muted)' }}>
              <WaveLoader size="md" variant="primary" />
              <span style={{ fontSize: '0.86rem', fontWeight: 500 }}>Loading orders...</span>
            </div>
          ) : loadError ? (
            <div style={{ padding: '2.5rem 1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--cf-text-muted)' }}>{loadError}</span>
              <Button size="sm" variant="primary" onClick={fetchOrders}>Retry</Button>
            </div>
          ) : (
            <Table
              className="is-embedded"
              columns={columns}
              data={paginatedOrders}
              keyField="dbId"
              onRowClick={(row) => navigate(`/admin/orders/${row.dbId}`)}
              emptyMessage="No orders match your current filters."
              pagination={{
                currentPage,
                pageSize,
                totalItems: filteredOrders.length,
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
    </div>
  );
}
