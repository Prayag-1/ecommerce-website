// Cancels online (QR) orders whose payment was rejected and the customer did
// not send new proof within store.config.json payments.payNow.autoCancelAfterDays.
// Only "failed" payments are touched, never ones waiting to be checked.
const Order = require('../models/order.model');
const Product = require('../models/product.model');
const brand = require('../config/brand');
const { sendPaymentExpiredEmail } = require('./paymentEmails');

const DAY_MS = 24 * 60 * 60 * 1000;
const LIVE = ['pending', 'processing'];

const rejectedAt = (order) => {
  const entry = [...(order.paymentHistory || [])].reverse().find(h => h.status === 'failed');
  return entry?.at || order.updatedAt;
};

const cancelExpiredPayments = async (now = new Date()) => {
  const days = Number(brand.payNow.autoCancelAfterDays);
  if (!days || days <= 0) return 0;
  const cutoff = now.getTime() - days * DAY_MS;

  const candidates = await Order.find({
    paymentMethod: 'pay-now',
    paymentStatus: 'failed',
    orderStatus: { $in: LIVE }
  }).select('paymentHistory updatedAt');

  let cancelled = 0;
  for (const candidate of candidates) {
    const at = rejectedAt(candidate);
    if (!at || new Date(at).getTime() > cutoff) continue;

    // Same conditions again, atomically, so a proof sent a moment ago wins
    const order = await Order.findOneAndUpdate(
      { _id: candidate._id, paymentStatus: 'failed', orderStatus: { $in: LIVE } },
      {
        $set: {
          orderStatus: 'cancelled',
          cancelledAt: now,
          cancelledBy: 'system',
          cancelReason: `Payment not confirmed and no new proof received within ${days} days`
        },
        $push: {
          paymentHistory: {
            status: 'failed',
            from: 'failed',
            note: `Order cancelled: no new payment proof within ${days} days`,
            byRole: 'system',
            at: now
          }
        }
      },
      { new: true }
    );
    if (!order) continue;
    cancelled += 1;

    for (const item of order.items) {
      await Product.updateOne(
        { _id: item.product, stock: { $type: 'number' } },
        { $inc: { stock: item.quantity } }
      );
    }
    sendPaymentExpiredEmail(order)
      .catch(err => console.error('Order cancelled email could not be sent:', err.message));
  }
  if (cancelled) console.log(`Cancelled ${cancelled} order(s) with unconfirmed payments`);
  return cancelled;
};

// Runs once shortly after start-up and then every hour (or
// PAYMENT_AUTOCANCEL_INTERVAL_MS). Set it to 0 to turn the job off.
const startPaymentAutoCancel = () => {
  const raw = process.env.PAYMENT_AUTOCANCEL_INTERVAL_MS;
  const interval = raw === undefined || raw === '' ? 60 * 60 * 1000 : Number(raw);
  if (!interval || interval < 0) return null;
  const run = () => cancelExpiredPayments().catch(err => console.error('Payment auto-cancel failed:', err.message));
  setTimeout(run, Math.min(interval, 30 * 1000)).unref();
  return setInterval(run, interval).unref();
};

module.exports = { cancelExpiredPayments, startPaymentAutoCancel };
