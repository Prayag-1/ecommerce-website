import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import { formatMoney } from '../../config/brand';

// Every figure on this page comes from GET /api/orders/admin/stats
// (real orders, products and customers). Costs and expenses are not
// recorded by the store, so there is no profit figure.

// Palette colours (see store.config.json / tailwind.config.js)
const STATUS_COLORS = {
  pending: '#D27A12',
  processing: '#4F7EDB',
  shipped: '#2457C5',
  delivered: '#0F766E',
  cancelled: '#94A3B8'
};
const CHART_COLOR = '#2457C5';
const STATUS_LABELS = {
  pending: 'Pending',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled'
};
const PAYMENT_LABELS = {
  pending: 'Pending',
  processing: 'Awaiting verification',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded'
};

const useDashboardStats = () => useQuery({
  queryKey: ['admin-dashboard-stats'],
  queryFn: async () => {
    const response = await api.get('/orders/admin/stats');
    return response.data.data;
  },
  staleTime: 60 * 1000
});

const AdminDashboard = () => {
  const [metric, setMetric] = useState('sales');
  const { data, isLoading, error, refetch } = useDashboardStats();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]" role="status" aria-label="Loading dashboard">
        <div className="h-10 w-10 rounded-full border-4 border-admin-slate-200 border-t-admin-ucla-500 animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white dark:bg-admin-slate-800 rounded-xl p-8 shadow-sm text-center">
        <p className="text-admin-slate-700 dark:text-admin-slate-200 mb-4">The dashboard figures could not be loaded.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-4 py-2 rounded-md bg-admin-slate-800 text-white text-sm font-medium"
        >
          Try again
        </button>
      </div>
    );
  }

  const { totals, thisMonth, monthly, ordersByStatus, topProducts, recentOrders } = data;
  const bestMonth = monthly.reduce((best, m) => (m.sales > (best?.sales || 0) ? m : best), null);
  const statusData = ordersByStatus
    .filter(s => s.count > 0)
    .map(s => ({ name: STATUS_LABELS[s.status] || s.status, value: s.count, color: STATUS_COLORS[s.status] || '#94a3b8' }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-2">
          <h1 className="font-heading text-3xl font-bold text-admin-slate-900 dark:text-white mb-2">Dashboard</h1>
          <p className="text-admin-slate-500 dark:text-admin-slate-400">Sales and orders from your store</p>
      </div>

      {data.awaitingVerification > 0 && (
        <Link
          to="/admin/orders"
          className="block rounded-xl border border-yellow-300 bg-yellow-50 dark:bg-yellow-900/20 dark:border-yellow-700 px-5 py-4 text-sm text-yellow-900 dark:text-yellow-200"
        >
          {data.awaitingVerification} pay-now {data.awaitingVerification === 1 ? 'payment is' : 'payments are'} waiting for verification. Open orders →
        </Link>
      )}

      {/* Key figures */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-admin-slate-200 dark:divide-admin-slate-800 rounded-xl border border-admin-slate-200 dark:border-admin-slate-800 bg-white dark:bg-admin-slate-900">
        <MetricCard title="Sales (all time)" value={formatMoney(totals.sales)} details={`${totals.orders} orders, cancelled orders excluded`} />
        <MetricCard title="Payments received" value={formatMoney(totals.paymentsReceived)} details="Orders marked as paid" />
        <MetricCard title="This month" value={formatMoney(thisMonth.sales)} details={`${thisMonth.orders} ${thisMonth.orders === 1 ? 'order' : 'orders'}`} />
        <MetricCard title="Average order value" value={formatMoney(totals.averageOrderValue)} details={`${data.products} products · ${data.customers} customers`} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-admin-slate-900 rounded-xl p-6 border border-admin-slate-200 dark:border-admin-slate-800">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-medium text-admin-slate-900 dark:text-admin-slate-100">Last 6 months</h2>
            <div className="flex items-center space-x-2">
              <MetricButton active={metric === 'sales'} onClick={() => setMetric('sales')} label="Sales" />
              <MetricButton active={metric === 'orders'} onClick={() => setMetric('orders')} label="Orders" />
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly}>
                <defs>
                  <linearGradient id="dashboardArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART_COLOR} stopOpacity={0.18} />
                    <stop offset="100%" stopColor={CHART_COLOR} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#DCE4EF" vertical={false} />
                <XAxis dataKey="label" />
                <YAxis allowDecimals={metric === 'sales'} />
                <Tooltip formatter={(value) => (metric === 'sales' ? formatMoney(value) : value)} />
                <Area type="monotone" dataKey={metric} name={metric === 'sales' ? 'Sales' : 'Orders'} stroke={CHART_COLOR} strokeWidth={2} fill="url(#dashboardArea)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {bestMonth && bestMonth.sales > 0 && (
            <p className="mt-4 text-sm text-admin-slate-500 dark:text-admin-slate-400">
              Best month: {bestMonth.label} {bestMonth.year}, {formatMoney(bestMonth.sales)} from {bestMonth.orders} {bestMonth.orders === 1 ? 'order' : 'orders'}
            </p>
          )}
        </div>

        <div className="bg-white dark:bg-admin-slate-900 rounded-xl p-6 border border-admin-slate-200 dark:border-admin-slate-800">
          <h2 className="text-lg font-medium text-admin-slate-900 dark:text-admin-slate-100 mb-6">Orders by status</h2>
          {statusData.length === 0 ? (
            <p className="text-sm text-admin-slate-500 dark:text-admin-slate-400">No orders yet.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>
                    {statusData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-admin-slate-900 rounded-xl p-6 border border-admin-slate-200 dark:border-admin-slate-800">
          <h2 className="text-lg font-medium text-admin-slate-900 dark:text-admin-slate-100 mb-4">Top products</h2>
          {topProducts.length === 0 ? (
            <p className="text-sm text-admin-slate-500 dark:text-admin-slate-400">No sales yet.</p>
          ) : (
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-admin-slate-500 dark:text-admin-slate-400">
                  <th className="py-2 font-medium">Product</th>
                  <th className="py-2 font-medium text-right">Sold</th>
                  <th className="py-2 font-medium text-right">Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-admin-slate-100 dark:divide-admin-slate-700">
                {topProducts.map(p => (
                  <tr key={p.productId}>
                    <td className="py-2 text-admin-slate-900 dark:text-admin-slate-100">{p.name}</td>
                    <td className="py-2 text-right text-admin-slate-700 dark:text-admin-slate-300">{p.quantity}</td>
                    <td className="py-2 text-right text-admin-slate-900 dark:text-admin-slate-100">{formatMoney(p.sales)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-white dark:bg-admin-slate-900 rounded-xl p-6 border border-admin-slate-200 dark:border-admin-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-admin-slate-900 dark:text-admin-slate-100">Recent orders</h2>
            <Link to="/admin/orders" className="text-sm text-admin-ucla-600 dark:text-admin-ucla-400 hover:underline">View all</Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="text-sm text-admin-slate-500 dark:text-admin-slate-400">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-admin-slate-100 dark:divide-admin-slate-700 text-sm">
              {recentOrders.map(o => (
                <li key={o._id} className="py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={`/admin/orders/${o._id}`} className="font-medium text-admin-slate-900 dark:text-admin-slate-100 hover:underline">
                      {o.orderNumber}
                    </Link>
                    <p className="text-xs text-admin-slate-500 dark:text-admin-slate-400 truncate">
                      {o.customer || 'Customer'} · {new Date(o.createdAt).toLocaleDateString()} · {STATUS_LABELS[o.orderStatus] || o.orderStatus} · {PAYMENT_LABELS[o.paymentStatus] || o.paymentStatus}
                    </p>
                  </div>
                  <span className="text-admin-slate-900 dark:text-admin-slate-100 whitespace-nowrap">{formatMoney(o.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

const MetricCard = ({ title, value, details }) => (
  <div className="p-5">
    <p className="text-sm font-medium text-admin-slate-600 dark:text-admin-slate-400">{title}</p>
    <div className="mt-2 flex items-baseline">
      <p className="font-heading text-2xl font-semibold text-admin-slate-900 dark:text-admin-slate-100">{value}</p>
    </div>
    <p className="mt-1 text-xs text-admin-slate-500 dark:text-admin-slate-400">{details}</p>
  </div>
);

const MetricButton = ({ active, onClick, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
      active
        ? 'bg-admin-slate-200 dark:bg-admin-slate-700 text-admin-slate-900 dark:text-white'
        : 'text-admin-slate-600 dark:text-admin-slate-400 hover:bg-admin-slate-100 dark:hover:bg-admin-slate-700'
    }`}
  >
    {label}
  </button>
);

export default AdminDashboard;
