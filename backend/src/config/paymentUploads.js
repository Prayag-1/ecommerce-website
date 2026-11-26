const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');

// Payment proofs are personal data: they are stored outside the public
// uploads folder and only served through short-lived signed links.
const PAYMENT_UPLOAD_DIR = path.resolve(
  process.env.PAYMENT_UPLOAD_DIR || path.join(__dirname, '../../private/payments')
);

const ensurePaymentUploadDir = () => {
  if (!fs.existsSync(PAYMENT_UPLOAD_DIR)) {
    fs.mkdirSync(PAYMENT_UPLOAD_DIR, { recursive: true, mode: 0o750 });
  }
  return PAYMENT_UPLOAD_DIR;
};

// Absolute path of an order's stored proof. Accepts the current format
// ("payments/<file>") and the old one ("/uploads/payments/<file>").
const paymentFilePath = (stored) => {
  if (!stored) return null;
  const file = path.basename(String(stored));
  return file ? path.join(PAYMENT_UPLOAD_DIR, file) : null;
};

const SIGNED_LINK_LIFETIME = '30m';

// Replace the stored value with a signed link that works in an <img> tag
const withSignedPaymentProof = (order) => {
  if (!order) return order;
  const obj = typeof order.toObject === 'function' ? order.toObject() : { ...order };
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
  PAYMENT_UPLOAD_DIR,
  ensurePaymentUploadDir,
  paymentFilePath,
  withSignedPaymentProof,
  verifyPaymentProofSignature
};
