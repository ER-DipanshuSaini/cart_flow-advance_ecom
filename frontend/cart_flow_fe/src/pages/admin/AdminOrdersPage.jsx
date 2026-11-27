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
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Sector,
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
} from '../../components/ui';
import {
  ORDER_STATUSES,
  getOrderStatusMeta,
  loadAdminOrders,
  saveAdminOrders,
} from '../../data/adminOrders';
import './AdminConsole.css';

const RANGE_OPTIONS = ['All', '7D', '1M', '6M', '1Y'];

function RangePills({ value, onChange }) {
  return (
    <div className="cf-admin-range-pills">
      {RANGE_OPTIONS.map((range) => (
        <button
          key={range}
          type="button"
          className={`cf-admin-range-pill ${value === range ? 'is-active' : ''}`}
          onClick={() => onChange(range)}
        >
          {range}
        </button>
      ))}
    </div>
  );
}

export default function AdminOrdersPage() {
  const navigate = useNavigate();
  const [orders] = useState(loadAdminOrders);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [trendRange, setTrendRange] = useState('All');
  const [mixRange, setMixRange] = useState('All');
  const [activePieIndex, setActivePieIndex] = useState(null);

  useEffect(() => {
    saveAdminOrders(orders);
  }, [orders]);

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
    const byDate = {};
    trendOrders.forEach((o) => {
      const datePart = String(o.date || '').split(',')[0].trim() || 'Recent';
      if (!byDate[datePart]) {
        byDate[datePart] = { label: datePart, value: 0, count: 0 };
      }
      if (o.status !== 'Cancelled') {
        byDate[datePart].value += Number(o.total || 0);
      }
      byDate[datePart].count += 1;
    });

    const dailySeries = Object.values(byDate).sort(
      (a, b) => new Date(a.label).getTime() - new Date(b.label).getTime()
    );

    const mixOrders = filterByRange(mixRange);

    const deliveredCount = mixOrders.filter((o) => o.status === 'Delivered').length;
    const inProgressCount = mixOrders.filter(
      (o) =>
        o.status === 'Confirmed' ||
        o.status === 'Package' ||
        o.status === 'Dispatch'
    ).length;
    const exceptionCount = mixOrders.filter(
      (o) =>
        o.status === 'Cancelled' ||
        o.status === 'Return Initiated' ||
        o.status === 'Return Pickup' ||
        o.status === 'Return Complete'
    ).length;

    const totalOrders = Math.max(mixOrders.length, 1);
    const deliveredPct = Math.round((deliveredCount / totalOrders) * 100);
    const inProgressPct = Math.round((inProgressCount / totalOrders) * 100);
    const exceptionPct = Math.max(0, 100 - deliveredPct - inProgressPct);

    return {
      dailySeries,
      deliveredCount,
      inProgressCount,
      exceptionCount,
      deliveredPct,
      inProgressPct,
      exceptionPct,
      mixTotal: mixOrders.length,
    };
  }, [orders, trendRange, mixRange]);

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
      width: '70px',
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
          {row.waybill && (
            <span className="cf-admin-inv-reviews" style={{ fontFamily: 'var(--cf-font-mono)' }}>
              {row.waybill}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'customer',
      label: 'Customer',
      render: (val, row) => (
        <div>
          <span style={{ fontWeight: 600, color: 'var(--cf-text-main)' }}>{val}</span>
          <div style={{ fontSize: '0.72rem', color: 'var(--cf-text-dim)' }}>{row.date}</div>
        </div>
      ),
    },
    {
      key: 'itemsSummary',
      label: 'Items & Value',
      render: (val, row) => (
        <div>
          <div style={{ color: 'var(--cf-text-main)', fontSize: '0.82rem' }}>{val}</div>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--cf-text-muted)' }}>
            ₹{Number(row.total).toLocaleString('en-IN')}
          </div>
        </div>
      ),
    },
    {
      key: 'paymentStatus',
      label: 'Payment',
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
            onClick={() => navigate(`/admin/orders/${row.id}`)}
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

      {/* 4 Unified Order KPI Cards */}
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

      {/* Order Analytics Graphs */}
      <div className="cf-admin-orders-charts-grid">
        {/* Chart 1: Daily Order Value (Recharts AreaChart) */}
        <Card>
          <Card.Body>
            <div className="cf-admin-chart-inline-head">
              <h3 className="cf-admin-chart-inline-title">Order Value</h3>
              <RangePills value={trendRange} onChange={setTrendRange} />
            </div>
            <div className="cf-admin-recharts-box">
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart
                  data={chartData.dailySeries}
                  margin={{ top: 12, right: 14, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="cfOrderTrendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--cf-accent-primary)" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="var(--cf-accent-primary)" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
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
                    formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Revenue']}
                    contentStyle={{
                      backgroundColor: 'var(--cf-bg-surface)',
                      border: '1px solid var(--cf-border-subtle)',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="var(--cf-accent-primary)"
                    strokeWidth={2.5}
                    fill="url(#cfOrderTrendGrad)"
                    dot={{
                      r: 4,
                      fill: 'var(--cf-bg-surface)',
                      stroke: 'var(--cf-accent-primary)',
                      strokeWidth: 2.5,
                    }}
                    activeDot={{ r: 6, fill: 'var(--cf-accent-primary)' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card.Body>
        </Card>

        {/* Chart 2: Fulfillment Mix (Recharts PieChart Donut) */}
        <Card>
          <Card.Body>
            <div className="cf-admin-chart-inline-head">
              <h3 className="cf-admin-chart-inline-title">Fulfillment Mix</h3>
              <RangePills value={mixRange} onChange={setMixRange} />
            </div>
            {(() => {
              const allSlices = [
                {
                  key: 'delivered',
                  name: 'Delivered',
                  value: chartData.deliveredCount,
                  pct: chartData.deliveredPct,
                  color: 'var(--cf-accent-primary)',
                },
                {
                  key: 'progress',
                  name: 'In Progress',
                  value: chartData.inProgressCount,
                  pct: chartData.inProgressPct,
                  color: '#3b82f6',
                },
                {
                  key: 'returns',
                  name: 'Returns / Cancelled',
                  value: chartData.exceptionCount,
                  pct: chartData.exceptionPct,
                  color: '#93c5fd',
                },
              ];
              const pieData = allSlices.filter((s) => s.value > 0);
              const hoveredObj =
                activePieIndex !== null ? pieData[activePieIndex] || null : null;

              const renderActiveShape = (props) => {
                const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
                return (
                  <Sector
                    cx={cx}
                    cy={cy}
                    innerRadius={innerRadius}
                    outerRadius={outerRadius + 7}
                    startAngle={startAngle}
                    endAngle={endAngle}
                    fill={fill}
                  />
                );
              };

              return (
                <div className="cf-admin-donut-stage">
                  <div className="cf-admin-donut-wrap">
                    <ResponsiveContainer width={236} height={236}>
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={66}
                          outerRadius={94}
                          startAngle={90}
                          endAngle={-270}
                          stroke="none"
                          activeIndex={activePieIndex === null ? undefined : activePieIndex}
                          activeShape={renderActiveShape}
                          onMouseEnter={(_, idx) => setActivePieIndex(idx)}
                          onMouseLeave={() => setActivePieIndex(null)}
                        >
                          {pieData.map((entry) => (
                            <Cell
                              key={entry.key}
                              fill={entry.color}
                              style={{ cursor: 'pointer', outline: 'none' }}
                            />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="cf-admin-donut-center">
                      {hoveredObj ? (
                        <>
                          <span className="cf-admin-donut-type">{hoveredObj.name}</span>
                          <span className="cf-admin-donut-pct">{hoveredObj.value}</span>
                          <span className="cf-admin-donut-type">{hoveredObj.pct}%</span>
                        </>
                      ) : (
                        <>
                          <span className="cf-admin-donut-type">Total Orders</span>
                          <span className="cf-admin-donut-pct">{chartData.mixTotal}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="cf-admin-donut-subtle-legend">
                    {allSlices.map((s) => {
                      const pieIdx = pieData.findIndex((p) => p.key === s.key);
                      const isActive = pieIdx !== -1 && activePieIndex === pieIdx;
                      return (
                        <span
                          key={s.key}
                          className={`cf-admin-donut-legend-chip ${isActive ? 'is-active' : ''}`}
                          onMouseEnter={() => {
                            if (pieIdx !== -1) setActivePieIndex(pieIdx);
                          }}
                          onMouseLeave={() => setActivePieIndex(null)}
                        >
                          <span className="cf-admin-donut-dot" style={{ backgroundColor: s.color }} />
                          <span>{s.name}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </Card.Body>
        </Card>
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
                { value: 'COD Pending', label: 'COD Pending' },
              ]}
            />
          </div>
        </div>

        <Card.Body style={{ padding: 0 }}>
          <Table
            className="is-embedded"
            columns={columns}
            data={paginatedOrders}
            keyField="id"
            onRowClick={(row) => navigate(`/admin/orders/${row.id}`)}
            emptyMessage="No orders match your current filters."
            pagination={{
              currentPage,
              pageSize,
              totalItems: filteredOrders.length,
              pageSizeOptions: [6, 10, 20],
              onPageChange: setCurrentPage,
              onPageSizeChange: (newSize) => {
                setPageSize(newSize);
                setCurrentPage(1);
              },
            }}
          />
        </Card.Body>
      </Card>
    </div>
  );
}
