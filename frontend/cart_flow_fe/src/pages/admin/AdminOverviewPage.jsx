import React, { useMemo, useState } from 'react';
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
import { Card, MetricCard, Table, Badge, Button } from '../../components/ui';
import RangePills from '../../components/common/RangePills';
import { getOrderStatusMeta, loadAdminOrders } from '../../data/adminOrders';
import { loadAdminCustomers } from '../../data/adminCustomers';
import { loadInventoryProducts } from '../../data/inventoryProducts';
import './AdminConsole.css';

const FALLBACK_PROD_IMG =
  'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=400&q=80';

export default function AdminOverviewPage() {
  const navigate = useNavigate();
  const [orders] = useState(loadAdminOrders);
  const [customers] = useState(loadAdminCustomers);
  const [products] = useState(loadInventoryProducts);
  const [ordersRange, setOrdersRange] = useState('All');
  const [trendRange, setTrendRange] = useState('All');
  const [mixRange, setMixRange] = useState('All');
  const [activePieIndex, setActivePieIndex] = useState(null);

  const analytics = useMemo(() => {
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

    const allValidOrders = orders.filter(
      (o) => o.status !== 'Cancelled' && o.status !== 'Return Complete'
    );
    const netRevenue = allValidOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const aov = allValidOrders.length > 0 ? Math.round(netRevenue / allValidOrders.length) : 0;
    const pendingDispatchCount = orders.filter(
      (o) => o.status === 'Confirmed' || o.status === 'Package'
    ).length;

    const activeCustomers = customers.filter((c) => c.status !== 'Blocked').length;
    const repeatCustomers = customers.filter((c) => Number(c.ordersCount || 0) > 1).length;
    const repeatRate =
      customers.length > 0 ? Math.round((repeatCustomers / customers.length) * 100) : 0;
    const lowStockCount = products.filter((p) => Number(p.stock ?? 24) <= 15).length;

    const groupByPeriod = (list, rangeKey) => {
      const useMonthly = rangeKey === '6M' || rangeKey === '1Y' || rangeKey === 'All';
      const bucketMap = {};
      list.forEach((o) => {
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

        if (!bucketMap[label]) {
          bucketMap[label] = { label, sortTime, value: 0, orders: 0 };
        }
        if (o.status !== 'Cancelled' && o.status !== 'Return Complete') {
          bucketMap[label].value += Number(o.total || 0);
        }
        bucketMap[label].orders += 1;
      });
      return Object.values(bucketMap).sort((a, b) => a.sortTime - b.sortTime);
    };

    // 1. Orders Volume BarChart (filtered by ordersRange)
    const ordersSeries = groupByPeriod(filterByRange(ordersRange), ordersRange);

    // 2. Revenue Trend AreaChart (filtered by trendRange)
    const dailySeries = groupByPeriod(filterByRange(trendRange), trendRange);

    // 2. Fulfillment Mix Donut (filtered by mixRange)
    const mixOrders = filterByRange(mixRange);
    const deliveredCount = mixOrders.filter((o) => o.status === 'Delivered').length;
    const inProgressCount = mixOrders.filter(
      (o) => o.status === 'Confirmed' || o.status === 'Package' || o.status === 'Dispatch'
    ).length;
    const exceptionCount = mixOrders.filter(
      (o) =>
        o.status === 'Cancelled' ||
        o.status === 'Return Initiated' ||
        o.status === 'Return Pickup' ||
        o.status === 'Return Complete'
    ).length;

    const totalMix = Math.max(mixOrders.length, 1);
    const deliveredPct = Math.round((deliveredCount / totalMix) * 100);
    const inProgressPct = Math.round((inProgressCount / totalMix) * 100);
    const exceptionPct = Math.max(0, 100 - deliveredPct - inProgressPct);

    // 3. Top Selling Products
    const productSalesMap = {};
    allValidOrders.forEach((o) => {
      (o.itemsList || []).forEach((item) => {
        const key = String(item.productId || item.title);
        const matched =
          products.find((p) => Number(p.id) === Number(item.productId)) ||
          products.find((p) => p.title.toLowerCase() === String(item.title || '').toLowerCase());
        if (!productSalesMap[key]) {
          productSalesMap[key] = {
            id: matched?.id || item.productId,
            title: item.title,
            category: matched?.category || 'Collection',
            imageUrl: matched?.imageUrl || item.imageUrl || FALLBACK_PROD_IMG,
            units: 0,
            revenue: 0,
          };
        }
        const qty = Number(item.qty || 1);
        productSalesMap[key].units += qty;
        productSalesMap[key].revenue += Number(item.price || 0) * qty;
      });
    });
    const topProducts = Object.values(productSalesMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 4);

    return {
      netRevenue,
      aov,
      totalOrders: orders.length,
      pendingDispatchCount,
      totalCustomers: customers.length,
      activeCustomers,
      repeatRate,
      totalProducts: products.length,
      lowStockCount,
      ordersSeries,
      dailySeries,
      mixTotal: mixOrders.length,
      deliveredCount,
      inProgressCount,
      exceptionCount,
      deliveredPct,
      inProgressPct,
      exceptionPct,
      topProducts,
    };
  }, [orders, customers, products, ordersRange, trendRange, mixRange]);

  const recentOrders = useMemo(() => orders.slice(0, 5), [orders]);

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
  ];

  const allSlices = [
    {
      key: 'delivered',
      name: 'Delivered',
      value: analytics.deliveredCount,
      pct: analytics.deliveredPct,
      color: 'var(--cf-accent-primary)',
    },
    {
      key: 'progress',
      name: 'In Progress',
      value: analytics.inProgressCount,
      pct: analytics.inProgressPct,
      color: '#3b82f6',
    },
    {
      key: 'returns',
      name: 'Returns / Cancelled',
      value: analytics.exceptionCount,
      pct: analytics.exceptionPct,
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

  return (
    <div className="cf-admin-content-inner">
      {/* 1. Clean Header */}
      <div className="cf-bo-page-header">
        <div>
          <h1 className="cf-bo-page-title">Operations Overview</h1>
        </div>
      </div>

      {/* 2. Top 4 Executive KPI Cards */}
      <div className="cf-bo-kpi-grid">
        <MetricCard
          title="Net Revenue"
          value={`₹${analytics.netRevenue.toLocaleString('en-IN')}`}
          subtext={`Avg. ₹${analytics.aov.toLocaleString('en-IN')} per order`}
          icon={IndianRupee}
        />
        <MetricCard
          title="Orders & Dispatch"
          value={analytics.totalOrders}
          subtext={`${analytics.pendingDispatchCount} needing dispatch`}
          icon={ShoppingBag}
          hasArrow
          onClick={() => navigate('/admin/orders')}
        />
        <MetricCard
          title="Customers"
          value={analytics.totalCustomers}
          subtext={`${analytics.activeCustomers} active • ${analytics.repeatRate}% repeat`}
          icon={Users}
          hasArrow
          onClick={() => navigate('/admin/customers')}
        />
        <MetricCard
          title="Inventory Health"
          value={`${analytics.totalProducts} SKUs`}
          subtext={`${analytics.lowStockCount} low stock alerts`}
          icon={Package}
          hasArrow
          onClick={() => navigate('/admin/inventory')}
        />
      </div>

      {/* 3. Primary Analytics: Orders (BarChart) + Fulfillment Mix (Donut) */}
      <div className="cf-admin-orders-charts-grid">
        <Card>
          <Card.Body>
            <div className="cf-admin-chart-inline-head">
              <h3 className="cf-admin-chart-inline-title">Orders</h3>
              <RangePills value={ordersRange} onChange={setOrdersRange} />
            </div>
            <div className="cf-admin-recharts-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.ordersSeries}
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
                    dataKey="orders"
                    fill="var(--cf-accent-primary)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card.Body>
        </Card>

        <Card>
          <Card.Body>
            <div className="cf-admin-chart-inline-head">
              <h3 className="cf-admin-chart-inline-title">Fulfillment Mix</h3>
              <RangePills value={mixRange} onChange={setMixRange} />
            </div>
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
                      <span className="cf-admin-donut-pct">{analytics.mixTotal}</span>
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
          </Card.Body>
        </Card>
      </div>

      {/* 4. Secondary 2-Column Spacious Row: Revenue Trend + Top Selling Products */}
      <div className="cf-admin-overview-two-grid">
        <Card>
          <Card.Body>
            <div className="cf-admin-chart-inline-head">
              <h3 className="cf-admin-chart-inline-title">Revenue Trend</h3>
              <RangePills value={trendRange} onChange={setTrendRange} />
            </div>
            <div className="cf-admin-recharts-box">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analytics.dailySeries}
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
                      `₹${Number(value).toLocaleString('en-IN')} (${item?.payload?.orders || 0} orders)`,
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
            <div className="cf-admin-top-products-list">
              {analytics.topProducts.map((prod) => (
                <button
                  key={prod.title}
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
          <Table
            className="is-embedded"
            columns={columns}
            data={recentOrders}
            keyField="id"
            onRowClick={(row) => navigate(`/admin/orders/${row.id}`)}
          />
        </Card.Body>
      </Card>
    </div>
  );
}
