const jwt = require('jsonwebtoken');

// Signed links for payment-proof images. The files themselves are stored
// privately through services/storage.service.js.

const SIGNED_LINK_LIFETIME = '30m';

// Replace the stored value with a signed link that works in an <img> tag
const withSignedPaymentProof = (order) => {
  if (!order) return order;
  const obj = typeof order.toObject === 'function' ? order.toObject() : { ...order };
  // Internal fields: duplicate-payment hash and the checkout's idempotency key
  delete obj.paymentProofHash;
  delete obj.clientRequestId;
  if (obj.paymentScreenshot) {
    const sig = jwt.sign(
      { orderId: obj._id.toString(), purpose: 'payment-proof' },
      process.env.JWT_SECRET,
      { expiresIn: SIGNED_LINK_LIFETIME }
    );
    obj.paymentScreenshot = `/api/orders/${obj._id}/payment-screenshot?sig=${sig}`;
  }
  return obj;
};

const verifyPaymentProofSignature = (orderId, sig) => {
  try {
    const decoded = jwt.verify(String(sig || ''), process.env.JWT_SECRET);
    return decoded.purpose === 'payment-proof' && decoded.orderId === String(orderId);
  } catch {
    return false;
  }
};

module.exports = {
  withSignedPaymentProof,
  verifyPaymentProofSignature
};
