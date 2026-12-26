import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IndianRupee,
  ShoppingBag,
  Users,
  Package,
  ArrowUpRight,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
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
  Card,
  MetricCard,
  Table,
  Badge,
  Button,
  WaveLoader,
} from '../../components/ui';
import RangePills from '../../components/common/RangePills';
import { getOrderStatusMeta } from '../../data/adminOrders';
import {
  getAdminOverviewAnalyticsApi,
  mapAdminOrder,
} from '../../services/ordersApi';
import './AdminConsole.css';

const FALLBACK_PROD_IMG = '/placeholder-product.svg';

export default function AdminOverviewPage() {
  const navigate = useNavigate();

  const [ordersRange, setOrdersRange] = useState('All');
  const [trendRange, setTrendRange] = useState('All');
  const [mixRange, setMixRange] = useState('All');
  const [activePieIndex, setActivePieIndex] = useState(null);

  const [loadingOverview, setLoadingOverview] = useState(true);
  const [hasLoadedOverview, setHasLoadedOverview] = useState(false);
  const [overviewError, setOverviewError] = useState('');

  const [loadingOrdersChart, setLoadingOrdersChart] = useState(true);
  const [loadingMixChart, setLoadingMixChart] = useState(true);
  const [loadingRevenueChart, setLoadingRevenueChart] = useState(true);

  const [kpis, setKpis] = useState({
    netRevenue: 0,
    aov: 0,
    totalOrders: 0,
    pendingDispatchCount: 0,
    totalCustomers: 0,
    activeCustomers: 0,
    repeatRate: 0,
    totalProducts: 0,
    lowStockCount: 0,
  });
  const [ordersSeries, setOrdersSeries] = useState([]);
  const [revenueSeries, setRevenueSeries] = useState([]);
  const [fulfillmentMix, setFulfillmentMix] = useState({
    total: 0,
    deliveredCount: 0,
    inProgressCount: 0,
    exceptionCount: 0,
    deliveredPct: 0,
    inProgressPct: 0,
    exceptionPct: 0,
  });
  const [topProducts, setTopProducts] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);

  const fetchFullOverview = () => {
    setLoadingOverview(true);
    setLoadingOrdersChart(true);
    setLoadingMixChart(true);
    setLoadingRevenueChart(true);
    setOverviewError('');

    getAdminOverviewAnalyticsApi({
      orders_period: ordersRange,
      revenue_period: trendRange,
      mix_period: mixRange,
    })
      .then((res) => {
        const d = res?.data || {};
        const k = d.kpis || {};
        setKpis({
          netRevenue: Number(k.net_revenue || 0),
          aov: Number(k.aov || 0),
          totalOrders: Number(k.total_orders || 0),
          pendingDispatchCount: Number(k.pending_dispatch_count || 0),
          totalCustomers: Number(k.total_customers || 0),
          activeCustomers: Number(k.active_customers || 0),
          repeatRate: Number(k.repeat_rate || 0),
          totalProducts: Number(k.total_products || 0),
          lowStockCount: Number(k.low_stock_count || 0),
        });
        setOrdersSeries(Array.isArray(d.orders_series) ? d.orders_series : []);
        setRevenueSeries(Array.isArray(d.revenue_series) ? d.revenue_series : []);
        const mix = d.fulfillment_mix || {};
        setFulfillmentMix({
          total: Number(mix.total || 0),
          deliveredCount: Number(mix.delivered_count || 0),
          inProgressCount: Number(mix.in_progress_count || 0),
          exceptionCount: Number(mix.exception_count || 0),
          deliveredPct: Number(mix.delivered_pct || 0),
          inProgressPct: Number(mix.in_progress_pct || 0),
          exceptionPct: Number(mix.exception_pct || 0),
        });
        setTopProducts(
          Array.isArray(d.top_products)
            ? d.top_products.map((p) => ({
                id: p.id,
                title: p.title,
                category: p.category || 'Collection',
                imageUrl: p.image_url || FALLBACK_PROD_IMG,
                units: Number(p.units || 0),
                revenue: Number(p.revenue || 0),
              }))
            : []
        );
        setRecentOrders(
          Array.isArray(d.recent_orders)
            ? d.recent_orders.map(mapAdminOrder).filter(Boolean)
            : []
        );
        setHasLoadedOverview(true);
      })
      .catch((err) => {
        setOverviewError(err?.message || 'Could not load overview analytics.');
      })
      .finally(() => {
        setLoadingOverview(false);
        setLoadingOrdersChart(false);
        setLoadingMixChart(false);
        setLoadingRevenueChart(false);
      });
  };

  useEffect(() => {
    fetchFullOverview();
  }, []);

  const handleOrdersRangeChange = (nextRange) => {
    setOrdersRange(nextRange);
    setLoadingOrdersChart(true);
    getAdminOverviewAnalyticsApi({
      section: 'orders_series',
      orders_period: nextRange,
    })
      .then((res) => {
        setOrdersSeries(Array.isArray(res?.data?.orders_series) ? res.data.orders_series : []);
      })
      .catch(() => {})
      .finally(() => setLoadingOrdersChart(false));
  };

  const handleMixRangeChange = (nextRange) => {
    setMixRange(nextRange);
    setActivePieIndex(null);
    setLoadingMixChart(true);
    getAdminOverviewAnalyticsApi({
      section: 'fulfillment_mix',
      mix_period: nextRange,
    })
      .then((res) => {
        const mix = res?.data?.fulfillment_mix || {};
        setFulfillmentMix({
          total: Number(mix.total || 0),
          deliveredCount: Number(mix.delivered_count || 0),
          inProgressCount: Number(mix.in_progress_count || 0),
          exceptionCount: Number(mix.exception_count || 0),
          deliveredPct: Number(mix.delivered_pct || 0),
          inProgressPct: Number(mix.in_progress_pct || 0),
          exceptionPct: Number(mix.exception_pct || 0),
        });
      })
      .catch(() => {})
      .finally(() => setLoadingMixChart(false));
  };

  const handleTrendRangeChange = (nextRange) => {
    setTrendRange(nextRange);
    setLoadingRevenueChart(true);
    getAdminOverviewAnalyticsApi({
      section: 'revenue_series',
      revenue_period: nextRange,
    })
      .then((res) => {
        setRevenueSeries(Array.isArray(res?.data?.revenue_series) ? res.data.revenue_series : []);
      })
      .catch(() => {})
      .finally(() => setLoadingRevenueChart(false));
  };

  const columns = [
    {
      key: 'id',
      label: 'Order',
      render: (val) => <Badge variant="mono">#{val}</Badge>,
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
          <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--cf-text-muted)' }}>
            ₹{Number(row.total).toLocaleString('en-IN')}
          </div>
        </div>
      ),
    },
    {
      key: 'paymentStatus',
      label: 'Payment',
      render: (val) => {
        const payStatus = val || 'Pending';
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
  ];

  const allSlices = [
    {
      key: 'delivered',
      name: 'Delivered',
      value: fulfillmentMix.deliveredCount,
      pct: fulfillmentMix.deliveredPct,
      color: 'var(--cf-accent-primary)',
    },
    {
      key: 'progress',
      name: 'In Progress',
      value: fulfillmentMix.inProgressCount,
      pct: fulfillmentMix.inProgressPct,
      color: '#3b82f6',
    },
    {
      key: 'returns',
      name: 'Returns / Cancelled',
      value: fulfillmentMix.exceptionCount,
      pct: fulfillmentMix.exceptionPct,
      color: '#93c5fd',
    },
  ];
  const pieData = allSlices.filter((s) => s.value > 0);
  const hoveredObj = activePieIndex !== null ? pieData[activePieIndex] || null : null;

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

  const renderCardLoader = (height = '100%') => (
    <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <WaveLoader size="md" variant="primary" />
    </div>
  );

  return (
    <div className="cf-admin-content-inner">
      {/* 1. Clean Header */}
      <div className="cf-bo-page-header">
        <div>
          <h1 className="cf-bo-page-title">Operations Overview</h1>
        </div>
        {overviewError && (
          <Button size="sm" variant="primary" onClick={fetchFullOverview}>
            Retry
          </Button>
        )}
      </div>

      {/* 2. Top 4 Executive KPI Cards */}
      <div className="cf-bo-kpi-grid">
        <MetricCard
          title="Net Revenue"
          value={`₹${kpis.netRevenue.toLocaleString('en-IN')}`}
          subtext={`Avg. ₹${kpis.aov.toLocaleString('en-IN')} per order`}
          icon={IndianRupee}
          loading={loadingOverview && !hasLoadedOverview}
        />
        <MetricCard
          title="Orders & Dispatch"
          value={kpis.totalOrders}
          subtext={`${kpis.pendingDispatchCount} needing dispatch`}
          icon={ShoppingBag}
          hasArrow
          loading={loadingOverview && !hasLoadedOverview}
          onClick={() => navigate('/admin/orders')}
        />
        <MetricCard
          title="Customers"
          value={kpis.totalCustomers}
          subtext={`${kpis.activeCustomers} active • ${kpis.repeatRate}% repeat`}
          icon={Users}
          hasArrow
          loading={loadingOverview && !hasLoadedOverview}
          onClick={() => navigate('/admin/customers')}
        />
        <MetricCard
          title="Inventory Health"
          value={`${kpis.totalProducts} SKUs`}
          subtext={`${kpis.lowStockCount} low stock alerts`}
          icon={Package}
          hasArrow
          loading={loadingOverview && !hasLoadedOverview}
          onClick={() => navigate('/admin/inventory')}
        />
      </div>

      {/* 3. Primary Analytics: Orders (BarChart) + Fulfillment Mix (Donut) */}
      <div className="cf-admin-orders-charts-grid">
        <Card>
          <Card.Body>
            <div className="cf-admin-chart-inline-head">
              <h3 className="cf-admin-chart-inline-title">Orders</h3>
              <RangePills value={ordersRange} onChange={handleOrdersRangeChange} />
            </div>
            <div className="cf-admin-recharts-box">
              {loadingOrdersChart ? (
                renderCardLoader()
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={ordersSeries}
                    margin={{ top: 10, right: 12, left: -18, bottom: -4 }}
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
                      minTickGap={18}
                      tick={{ fontSize: 12, fill: 'var(--cf-text-muted)' }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: 'var(--cf-text-dim)' }}
                    />
                    <Tooltip
                      cursor={false}
                      formatter={(value) => [`${value} order(s)`, 'Orders']}
                      contentStyle={{
                        backgroundColor: 'var(--cf-bg-surface)',
                        border: '1px solid var(--cf-border-subtle)',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="count"
                      fill="var(--cf-accent-primary)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={44}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card.Body>
        </Card>

        <Card>
          <Card.Body>
            <div className="cf-admin-chart-inline-head">
              <h3 className="cf-admin-chart-inline-title">Fulfillment Mix</h3>
              <RangePills value={mixRange} onChange={handleMixRangeChange} />
            </div>
            {loadingMixChart ? (
              <div className="cf-admin-recharts-box">{renderCardLoader()}</div>
            ) : (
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
                        <span className="cf-admin-donut-pct">{fulfillmentMix.total}</span>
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
            )}
          </Card.Body>
        </Card>
      </div>

      {/* 4. Secondary 2-Column Spacious Row: Revenue Trend + Top Selling Products */}
      <div className="cf-admin-overview-two-grid">
        <Card>
          <Card.Body>
            <div className="cf-admin-chart-inline-head">
              <h3 className="cf-admin-chart-inline-title">Revenue Trend</h3>
              <RangePills value={trendRange} onChange={handleTrendRangeChange} />
            </div>
            <div className="cf-admin-recharts-box">
              {loadingRevenueChart ? (
                renderCardLoader()
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={revenueSeries}
                    margin={{ top: 10, right: 12, left: -12, bottom: -4 }}
                  >
                    <defs>
                      <linearGradient id="cfOverviewTrendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--cf-accent-primary)" stopOpacity="0.26" />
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
                      minTickGap={18}
                      tick={{ fontSize: 12, fill: 'var(--cf-text-muted)' }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: 'var(--cf-text-dim)' }}
                      tickFormatter={(v) => `₹${Math.round(v / 100) / 10}k`}
                    />
                    <Tooltip
                      formatter={(value, _name, item) => [
                        `₹${Number(value).toLocaleString('en-IN')} (${item?.payload?.count || 0} orders)`,
                        'Revenue',
                      ]}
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
                      fill="url(#cfOverviewTrendGrad)"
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
              )}
            </div>
          </Card.Body>
        </Card>

        <Card>
          <Card.Body>
            <div className="cf-admin-chart-inline-head">
              <h3 className="cf-admin-chart-inline-title">Top Selling Products</h3>
              <Button size="sm" variant="outline" onClick={() => navigate('/admin/inventory')}>
                Catalog
              </Button>
            </div>
            {loadingOverview && !hasLoadedOverview ? (
              renderCardLoader('220px')
            ) : topProducts.length === 0 ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--cf-text-muted)', fontSize: '0.88rem' }}>
                No product sales recorded yet.
              </div>
            ) : (
              <div className="cf-admin-top-products-list">
                {topProducts.map((prod) => (
                  <button
                    key={prod.id || prod.title}
                    type="button"
                    className="cf-admin-top-prod-row"
                    onClick={() => {
                      if (prod.id) navigate(`/admin/inventory/${prod.id}/edit`);
                    }}
                  >
                    <img
                      src={prod.imageUrl}
                      alt={prod.title}
                      className="cf-admin-inv-thumb"
                      style={{ width: '42px', height: '42px' }}
                    />
                    <div className="cf-admin-top-prod-info">
                      <strong>{prod.title}</strong>
                      <span>
                        {prod.category} • {prod.units} unit(s) sold
                      </span>
                    </div>
                    <strong className="cf-admin-top-prod-rev">
                      ₹{prod.revenue.toLocaleString('en-IN')}
                    </strong>
                  </button>
                ))}
              </div>
            )}
          </Card.Body>
        </Card>
      </div>

      {/* 5. Recent Orders Table */}
      <Card>
        <Card.Header
          title="Recent Orders"
          action={
            <Button
              size="sm"
              variant="outline"
              iconRight={ArrowUpRight}
              onClick={() => navigate('/admin/orders')}
            >
              All Orders
            </Button>
          }
        />
        <Card.Body style={{ padding: 0 }}>
          {loadingOverview && !hasLoadedOverview ? (
            renderCardLoader('180px')
          ) : overviewError ? (
            <div style={{ padding: '2.25rem 1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--cf-text-muted)' }}>{overviewError}</span>
              <Button size="sm" variant="primary" onClick={fetchFullOverview}>Retry</Button>
            </div>
          ) : (
            <Table
              className="is-embedded"
              columns={columns}
              data={recentOrders}
              keyField="dbId"
              emptyMessage="No orders placed yet."
              onRowClick={(row) => navigate(`/admin/orders/${row.dbId}`)}
            />
          )}
        </Card.Body>
      </Card>
    </div>
  );
}
