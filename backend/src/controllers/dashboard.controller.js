// Admin dashboard figures, computed from real orders, products and users.
const Order = require('../models/order.model');
const Product = require('../models/product.model');
const User = require('../models/user.model');
const ApiResponse = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');
const brand = require('../config/brand');

const MONTHS_SHOWN = 6;

// Start of the month `monthsBack` months before now, in the store's timezone
// (approximated at UTC midnight; good enough for monthly grouping)
const startOfMonthsAgo = (monthsBack) => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsBack, 1));
};

// @desc    Dashboard statistics
// @route   GET /api/orders/admin/stats
// @access  Private/Admin
exports.getDashboardStats = catchAsync(async (req, res) => {
  const tz = brand.timezone;
  const notCancelled = { orderStatus: { $ne: 'cancelled' } };
  const monthStart = startOfMonthsAgo(0);
  const seriesStart = startOfMonthsAgo(MONTHS_SHOWN - 1);

  const [
    totalsAgg,
    thisMonthAgg,
    monthlyAgg,
    statusAgg,
    topProductsAgg,
    awaitingVerification,
    productsCount,
    customersCount,
    recentOrders
  ] = await Promise.all([
    // Sales = orders that are not cancelled; payments received = marked paid
    Order.aggregate([
      { $match: notCancelled },
      {
        $group: {
          _id: null,
          sales: { $sum: '$total' },
          orders: { $sum: 1 },
          paid: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } }
        }
      }
    ]),
    Order.aggregate([
      { $match: { ...notCancelled, createdAt: { $gte: monthStart } } },
      { $group: { _id: null, sales: { $sum: '$total' }, orders: { $sum: 1 } } }
    ]),
    Order.aggregate([
      { $match: { ...notCancelled, createdAt: { $gte: seriesStart } } },
      {
        $group: {
          _id: {
            year: { $year: { date: '$createdAt', timezone: tz } },
            month: { $month: { date: '$createdAt', timezone: tz } }
          },
          sales: { $sum: '$total' },
          orders: { $sum: 1 }
        }
      }
    ]),
    Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: notCancelled },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          quantity: { $sum: '$items.quantity' },
          sales: { $sum: { $multiply: ['$items.price', '$items.quantity'] } }
        }
      },
      { $sort: { sales: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'products', localField: '_id', foreignField: '_id', as: 'product' } },
      { $project: { quantity: 1, sales: 1, name: { $ifNull: [{ $arrayElemAt: ['$product.name', 0] }, 'Deleted product'] } } }
    ]),
    Order.countDocuments({ paymentMethod: 'pay-now', paymentStatus: 'processing', ...notCancelled }),
    Product.countDocuments({}),
    User.countDocuments({ role: 'user' }),
    Order.find({})
      .sort({ createdAt: -1 })
      .limit(5)
      .select('orderNumber total orderStatus paymentStatus paymentMethod createdAt user')
      .populate('user', 'name')
  ]);

  // Fill in months that had no orders so the chart has a point for each month
  const monthly = [];
  for (let i = MONTHS_SHOWN - 1; i >= 0; i--) {
    const d = startOfMonthsAgo(i);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    const found = monthlyAgg.find(m => m._id.year === year && m._id.month === month);
    monthly.push({
      year,
      month,
      label: d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }),
      sales: Math.round((found?.sales || 0) * 100) / 100,
      orders: found?.orders || 0
    });
  }

  const totals = totalsAgg[0] || { sales: 0, orders: 0, paid: 0 };
  const thisMonth = thisMonthAgg[0] || { sales: 0, orders: 0 };

  res.status(200).json(new ApiResponse(200, {
    currencySymbol: brand.currencySymbol,
    totals: {
      sales: totals.sales,
      paymentsReceived: totals.paid,
      orders: totals.orders,
      averageOrderValue: totals.orders ? Math.round((totals.sales / totals.orders) * 100) / 100 : 0
    },
    thisMonth: { sales: thisMonth.sales, orders: thisMonth.orders },
    awaitingVerification,
    products: productsCount,
    customers: customersCount,
    monthly,
    ordersByStatus: statusAgg.map(s => ({ status: s._id, count: s.count })),
    topProducts: topProductsAgg.map(p => ({ productId: p._id, name: p.name, quantity: p.quantity, sales: Math.round(p.sales * 100) / 100 })),
    recentOrders: recentOrders.map(o => ({
      _id: o._id,
      orderNumber: o.orderNumber,
      total: o.total,
      orderStatus: o.orderStatus,
      paymentStatus: o.paymentStatus,
      paymentMethod: o.paymentMethod,
      createdAt: o.createdAt,
      customer: o.user?.name || ''
    }))
  }, 'Dashboard statistics'));
});
