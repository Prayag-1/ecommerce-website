import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Heart, Package, ShoppingBag, User } from 'lucide-react';
import { useWishlist } from '../../contexts/WishlistContext';
import { useUserOrders } from '../../hooks/queries/useOrderQueries';
import SectionHeader from '../../components/ui/SectionHeader';
import EmptyState from '../../components/ui/EmptyState';
import { formatMoney } from '../../config/brand';

const STATUS_STYLE = {
  pending: 'bg-accent-100 text-accent-800',
  processing: 'bg-secondary-50 text-secondary-700',
  shipped: 'bg-secondary-100 text-secondary-800',
  delivered: 'bg-green-50 text-green-700',
  cancelled: 'bg-gray-100 text-gray-600'
};

export const StatusBadge = ({ status = 'pending' }) => (
  <span className={`badge ${STATUS_STYLE[status] || STATUS_STYLE.pending}`}>
    {status.charAt(0).toUpperCase() + status.slice(1)}
  </span>
);

const OrderRow = ({ order }) => {
  const items = (order.items || []).reduce((n, i) => n + (i.quantity || 0), 0);
  return (
    <Link to={`/account/orders/${order._id}`} className="flex items-center gap-4 px-4 py-4 hover:bg-gray-50 sm:px-5">
      <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-600 sm:inline-flex">
        <Package className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-gray-900">#{order.orderNumber}</p>
        <p className="mt-0.5 text-xs text-gray-500">
          {new Date(order.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
          {items > 0 && ` · ${items} item${items === 1 ? '' : 's'}`}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1">
        <span className="text-sm font-semibold text-gray-900">{formatMoney(order.total)}</span>
        <StatusBadge status={order.orderStatus} />
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />
    </Link>
  );
};

const Shortcut = ({ to, icon: Icon, title, text }) => (
  <Link to={to} className="card-white flex items-center gap-4 transition-colors hover:border-gray-900">
    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-700">
      <Icon className="h-5 w-5" />
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-sm font-semibold text-gray-900">{title}</p>
      <p className="truncate text-xs text-gray-500">{text}</p>
    </div>
    <ChevronRight className="h-4 w-4 text-gray-400" />
  </Link>
);

const DashboardPage = () => {
  const { wishlistItems = [] } = useWishlist();
  const { data, isLoading, error } = useUserOrders({ suspense: false, retry: 1 });
  const orders = data?.orders || [];

  return (
    <div className="space-y-10">
      <section>
        <SectionHeader title="Recent orders" actionTo={orders.length > 0 ? '/account/orders' : undefined} action="All orders" />
        {isLoading ? (
          <div className="card-white space-y-3">
            {[0, 1, 2].map(i => <div key={i} className="h-10 rounded bg-gray-100" />)}
          </div>
        ) : error ? (
          <p className="card text-sm text-gray-600">We couldn't load your orders. Please refresh the page.</p>
        ) : orders.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No orders yet"
            text="When you place an order, you can follow it here."
            actionTo="/products"
            actionLabel="Start shopping"
          />
        ) : (
          <div className="divide-y divide-gray-200 overflow-hidden rounded-card border border-gray-200 bg-white">
            {orders.slice(0, 4).map(order => <OrderRow key={order._id} order={order} />)}
          </div>
        )}
      </section>

      <section>
        <SectionHeader title="Shortcuts" />
        <div className="grid gap-3 sm:grid-cols-3">
          <Shortcut to="/account/wishlist" icon={Heart} title="Wishlist" text={`${wishlistItems.length} saved item${wishlistItems.length === 1 ? '' : 's'}`} />
          <Shortcut to="/account/profile" icon={User} title="Profile & address" text="Name, phone and delivery address" />
          <Shortcut to="/products" icon={ShoppingBag} title="Keep shopping" text="See what's new in the store" />
        </div>
      </section>
    </div>
  );
};

export default DashboardPage;
