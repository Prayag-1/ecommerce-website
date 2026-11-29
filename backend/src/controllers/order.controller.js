const { escapeRegex } = require('../utils/searchUtils');
const Order = require('../models/order.model');
const Cart = require('../models/cart.model');
const Product = require('../models/product.model');
const FlashDeal = require('../models/flashDeal.model');
const User = require('../models/user.model');
const ApiError = require('../utils/ApiError');
const brand = require('../config/brand');
const crypto = require('crypto');
const sharp = require('sharp');

const PAYMENT_STATUSES = ['pending', 'processing', 'paid', 'failed', 'refunded'];
// Transaction IDs: letters, digits and - _ / . #, 4-64 characters
const PAYMENT_REFERENCE_PATTERN = /^[A-Z0-9][A-Z0-9\-_/.#]{3,63}$/;
const normalizeReference = (value) => String(value || '').toUpperCase().replace(/\s+/g, '');
const ApiResponse = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');
const mongoose = require('mongoose');
const path = require('path');
const { bufferMatchesName } = require('../utils/fileSignature');
const { withSignedPaymentProof, verifyPaymentProofSignature } = require('../config/paymentUploads');
const storage = require('../services/storage.service');
const { sendPaymentStatusEmail, sendPaymentResubmittedToAdmins } = require('../services/paymentEmails');
const { sendOrderNotificationToAdmins, sendOrderConfirmationToCustomer, sendOrderNotificationToVendors } = require('../services/email.service');

// Helper function to calculate order totals
const calculateOrderTotals = (items) => {
  const subtotal = items.reduce((total, item) => {
    return total + (item.price * item.quantity);
  }, 0);
  
  // Fixed shipping for now - could be calculated based on location, weight, etc.
  // Flat shipping from store.config.json (orders.flatShipping)
  const shipping = brand.flatShipping;
  
  return {
    subtotal,
    shipping,
    total: subtotal + shipping
  };
};

// Helper to derive parent order status from sub-orders
const deriveParentOrderStatus = (subOrders) => {
  if (!Array.isArray(subOrders) || subOrders.length === 0) return null;
  const statuses = subOrders.map(so => so.status);
  const all = (s) => statuses.every(st => st === s);
  const any = (s) => statuses.some(st => st === s);
  if (all('cancelled')) return 'cancelled';
  if (all('delivered')) return 'delivered';
  if (any('shipped') || any('delivered')) return 'shipped';
  if (any('processing')) return 'processing';
  return 'pending';
};

// Checks pay-now proof sent by a customer: a real JPG/PNG screenshot plus the
// transaction ID from their banking app. The image is re-encoded (removes
// location/device metadata and anything hidden in the file) and both are
// checked for reuse on other live orders. Used at checkout and when the
// customer re-sends proof after a rejection.
const checkPaymentProof = async (req, excludeOrderId) => {
  if (!req.file) {
    throw new ApiError(400, 'Please upload a screenshot of your payment');
  }
  if (!bufferMatchesName(req.file.buffer, req.file.originalname)) {
    throw new ApiError(400, 'Payment screenshot must be a JPG or PNG image');
  }
  const paymentReference = normalizeReference(req.body.paymentReference);
  if (!PAYMENT_REFERENCE_PATTERN.test(paymentReference)) {
    throw new ApiError(400, `Please enter the ${brand.payNow.referenceLabel} from your payment (4-64 letters or numbers)`);
  }
  const proofHash = crypto.createHash('sha256').update(req.file.buffer).digest('hex');
  let proofBody;
  let proofType;
  try {
    const isPng = path.extname(req.file.originalname).toLowerCase() === '.png';
    const image = sharp(req.file.buffer, { failOn: 'error' }).rotate();
    proofBody = isPng ? await image.png().toBuffer() : await image.jpeg({ quality: 90 }).toBuffer();
    proofType = isPng ? 'image/png' : 'image/jpeg';
  } catch {
    throw new ApiError(400, 'Payment screenshot must be a JPG or PNG image');
  }
  const reused = await Order.findOne({
    ...(excludeOrderId ? { _id: { $ne: excludeOrderId } } : {}),
    orderStatus: { $ne: 'cancelled' },
    $or: [{ paymentProofHash: proofHash }, { paymentReference }]
  }).select('_id');
  if (reused) {
    throw new ApiError(409, 'This payment has already been used for another order. If you think this is a mistake, please contact support.');
  }
  return { paymentReference, proofHash, proofBody, proofType };
};

// @desc    Create a new order
// @route   POST /api/orders
// @access  Private
exports.createOrder = catchAsync(async (req, res) => {
  const userId = req.user._id;

  // A retried checkout sends the same Idempotency-Key and gets the order it
  // already created instead of a second one
  const clientRequestId = String(req.get('Idempotency-Key') || req.body.clientRequestId || '').trim() || undefined;
  if (clientRequestId && !/^[A-Za-z0-9_-]{8,100}$/.test(clientRequestId)) {
    throw new ApiError(400, 'Invalid Idempotency-Key');
  }
  const existingOrder = async () => clientRequestId
    ? Order.findOne({ user: userId, clientRequestId }).populate({ path: 'items.product', select: 'name slug images' })
    : null;
  const replay = await existingOrder();
  if (replay) {
    return res.status(200).json(new ApiResponse(200, withSignedPaymentProof(replay), 'Order already placed'));
  }

  // Payment screenshot must really be a JPEG/PNG, not just named like one
  if (req.file && !bufferMatchesName(req.file.buffer, req.file.originalname)) {
    throw new ApiError(400, 'Payment screenshot must be a JPG or PNG image');
  }
  
  // Parse shippingDetails if it's a JSON string (from FormData)
  let shippingDetails;
  let paymentMethod;
  
  try {
    if (typeof req.body.shippingDetails === 'string') {
      shippingDetails = JSON.parse(req.body.shippingDetails);
    } else {
      shippingDetails = req.body.shippingDetails;
    }
    paymentMethod = req.body.paymentMethod;
  } catch (error) {
    throw new ApiError(400, 'Invalid shipping details format');
  }
  
  if (!shippingDetails || typeof shippingDetails !== 'object') {
    throw new ApiError(400, 'Shipping details are required');
  }

  if (!['pay-later', 'pay-now'].includes(paymentMethod)) {
    throw new ApiError(400, 'Please choose a payment method');
  }

  // Pay now = customer paid by QR and sends proof: a screenshot plus the
  // transaction ID from their banking app. Both are checked for reuse.
  let paymentReference;
  let proofHash;
  let proofBody;
  let proofType;
  if (paymentMethod === 'pay-now') {
    if (!brand.payNow.enabled) {
      throw new ApiError(400, 'Online payment is not available. Please choose pay later.');
    }
    ({ paymentReference, proofHash, proofBody, proofType } = await checkPaymentProof(req));
  }

  // Validate required shipping fields
  const requiredFields = ['fullName', 'email', 'phone', 'address', 'city', 'province'];
  const missingFields = requiredFields.filter(field => !shippingDetails[field]);
  
  if (missingFields.length > 0) {
    throw new ApiError(400, `Missing required shipping fields: ${missingFields.join(', ')}`);
  }
  
  // Get user's cart
  const cart = await Cart.findOne({ user: userId })
    .populate({
      path: 'items.product',
      select: 'name slug images regularPrice specialOfferPrice discountType discountValue stock vendor status'
    });
  
  if (!cart || cart.items.length === 0) {
    throw new ApiError(400, 'Your cart is empty');
  }
  
  // Items whose product no longer exists (deleted products, or flash deals
  // with no linked product) cannot be ordered: drop them and ask to review
  const missing = cart.items.filter(item => !item.product);
  if (missing.length > 0) {
    await Cart.updateOne({ user: userId }, { $pull: { items: { _id: { $in: missing.map(i => i._id) } } } });
    throw new ApiError(400, 'Some items in your cart are no longer available and were removed. Please review your cart.');
  }

  // Load the flash deals referenced by cart items; their price is only
  // honoured while the deal is live and still points at the same product
  // Cart attributes are a Map of strings ("isFlashDeal" is stored as "true")
  const attrsOf = (item) => item.attributes instanceof Map
    ? Object.fromEntries(item.attributes)
    : { ...(item.attributes || {}) };
  const isFlashItem = (attrs) => attrs.isFlashDeal === true || attrs.isFlashDeal === 'true';
  const flashDealIds = cart.items
    .map(attrsOf)
    .filter(attrs => isFlashItem(attrs) && mongoose.Types.ObjectId.isValid(attrs.flashDealId))
    .map(attrs => attrs.flashDealId);
  const flashDeals = flashDealIds.length
    ? await FlashDeal.find({ _id: { $in: flashDealIds } })
    : [];
  const flashDealMap = new Map(flashDeals.map(d => [d._id.toString(), d]));
  const now = new Date();

  const vendors = new Set();
  const orderItems = [];
  for (const item of cart.items) {
    const product = item.product;
    const quantity = Number(item.quantity);
    const attrs = attrsOf(item);

    if (product.status !== 'active') {
      throw new ApiError(400, `${product.name} is no longer available`);
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new ApiError(400, `Invalid quantity for ${product.name}`);
    }
    if (product.stock !== undefined && product.stock !== null && product.stock < quantity) {
      throw new ApiError(400, `Only ${product.stock} units of ${product.name} are available`);
    }

    // Normal selling price (special offer, else discount, else regular)
    let price = product.regularPrice;
    if (product.specialOfferPrice && product.specialOfferPrice < product.regularPrice) {
      price = product.specialOfferPrice;
    } else if (product.discountValue > 0) {
      if (product.discountType === 'percentage') {
        price = product.regularPrice * (1 - product.discountValue / 100);
      } else {
        price = product.regularPrice - product.discountValue;
      }
    }

    // Flash-deal price, checked against the deal itself (never the cart copy)
    if (isFlashItem(attrs)) {
      const deal = flashDealMap.get(String(attrs.flashDealId));
      const live = deal && deal.isActive
        && (!deal.startDate || deal.startDate <= now)
        && (!deal.endDate || deal.endDate >= now)
        && deal.productId && deal.productId.toString() === product._id.toString();
      if (!live) {
        // Turn it back into a normal cart item so the next attempt uses the normal price
        await Cart.updateOne(
          { user: userId, 'items._id': item._id },
          { $set: { 'items.$.attributes': {} } }
        );
        throw new ApiError(400, `The flash deal for ${product.name} has ended. Your cart now shows the regular price; please review it.`);
      }
      price = deal.flashPrice;
    }

    if (product.vendor) {
      vendors.add(product.vendor.toString());
    }

    orderItems.push({
      product: product._id,
      quantity,
      price: Math.round(Math.max(price, 0) * 100) / 100,
      attributes: attrs
    });
  }

  // Reserve stock atomically: each decrement only succeeds if enough stock is
  // left at that moment, so two simultaneous orders cannot oversell
  const reserved = [];
  const releaseReserved = () => Promise.all(reserved.map(r =>
    Product.updateOne({ _id: r.product }, { $inc: { stock: r.quantity } })
  ));
  for (const item of orderItems) {
    const product = cart.items.find(ci => ci.product._id.toString() === item.product.toString()).product;
    if (product.stock === undefined || product.stock === null) continue; // stock not tracked
    const updated = await Product.findOneAndUpdate(
      { _id: item.product, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } },
      { new: true }
    );
    if (!updated) {
      await releaseReserved();
      throw new ApiError(400, `Not enough stock left for ${product.name}`);
    }
    reserved.push({ product: item.product, quantity: item.quantity });
  }

  // Calculate order totals
  const { subtotal, shipping, total } = calculateOrderTotals(orderItems);
  
  // Create paymentScreenshot field if we have req.file (for pay-now method)
  // Payment proofs are personal data: stored privately, shown via signed links
  let paymentScreenshot;
  if (proofBody) {
    try {
      const saved = await storage.save({
        key: storage.uniqueName(req.file.originalname, 'payments/'),
        body: proofBody,
        contentType: proofType,
        visibility: 'private'
      });
      paymentScreenshot = saved.key;
    } catch (err) {
      await releaseReserved();
      throw err;
    }
  }
  
  // Set initial payment status based on payment method
  const paymentStatus = paymentMethod === 'pay-now' ? 'processing' : 'pending';
  
  // Generate a unique order number manually since the pre-save hook isn't working
  const randomId = Math.floor(100000 + Math.random() * 900000);
  const dateStr = new Date().toISOString().split('T')[0].replace(/-/g, '');
  const orderNumber = `${brand.orderNumberPrefix}${dateStr}${randomId}`;
  
  // Create the order (release the reserved stock if this fails)
  let order;
  try {
  order = await Order.create({
    orderNumber,
    user: userId,
    items: orderItems,
    subtotal,
    shipping,
    total,
    shippingDetails,
    paymentMethod,
    paymentStatus,
    paymentScreenshot,
    paymentReference,
    paymentProofHash: proofHash,
    paymentHistory: [{
      status: paymentStatus,
      note: paymentMethod === 'pay-now' ? 'Payment proof submitted by customer' : 'Pay later',
      by: userId,
      byRole: 'customer'
    }],
    clientRequestId,
    vendors: Array.from(vendors) // Convert Set to Array for MongoDB
  });
  } catch (err) {
    await releaseReserved();
    if (paymentScreenshot) {
      await storage.remove({ key: paymentScreenshot, visibility: 'private' }).catch(() => {});
    }
    // Two copies of the same checkout arrived at once: return the one that won
    if (err.code === 11000 && clientRequestId) {
      const winner = await existingOrder();
      if (winner) {
        return res.status(200).json(new ApiResponse(200, withSignedPaymentProof(winner), 'Order already placed'));
      }
    }
    throw err;
  }

  // Sub-order system removed: keep parent-level order fields only (backward compatible: subOrders remains empty)
  
  // Populate the order with product details for the response
  await order.populate({
    path: 'items.product',
    select: 'name slug images'
  });
  
  // Clear the user's cart
  await Cart.findOneAndUpdate(
    { user: userId },
    { $set: { items: [] } }
  );
  
  // (Stock was already reserved above, before the order was created)

  // Send email notification to all admin users
  try {
    // Find all admin users
    const adminUsers = await User.find({ role: 'admin' }).select('email');
    
    if (adminUsers.length > 0) {
      const adminEmails = adminUsers.map(admin => admin.email);
      
      // Send email notification to all admins
      await sendOrderNotificationToAdmins(order, adminEmails);
      console.log(`Order notification sent to ${adminEmails.length} admin(s)`);
    } else {
      console.warn('No admin users found to send order notification');
    }
  } catch (emailError) {
    // Log error but don't fail the order creation
    console.error('Failed to send order notification email to admins:', emailError.message);
    // You might want to store this in a failed email queue for retry later
  }

  // Send order confirmation email to customer
  try {
    const customerEmail = order.shippingDetails.email;
    if (customerEmail) {
      // Populate the order with product details for email
      const populatedOrder = await Order.findById(order._id)
        .populate({
          path: 'items.product',
          select: 'name slug images regularPrice specialOfferPrice'
        });
      
      await sendOrderConfirmationToCustomer(populatedOrder, customerEmail);
      console.log('Order confirmation email sent to customer');
    } else {
      console.warn('No customer email found to send order confirmation');
    }
  } catch (emailError) {
    // Log error but don't fail the order creation
    console.error('Failed to send order confirmation email to customer:', emailError.message);
    // You might want to store this in a failed email queue for retry later
  }

  // Send order notification email to vendors
  try {
    // Populate the order with product and vendor details for vendor emails
    const populatedOrderForVendors = await Order.findById(order._id)
      .populate({
        path: 'items.product',
        select: 'name slug images regularPrice specialOfferPrice vendor',
        populate: {
          path: 'vendor',
          select: 'name email'
        }
      });
    
    // Filter out items that don't have vendors (admin products)
    const vendorItems = populatedOrderForVendors.items.filter(item => item.product.vendor);
    
    if (vendorItems.length > 0) {
      await sendOrderNotificationToVendors(populatedOrderForVendors, vendorItems);
      console.log(`Order notification sent to vendors for ${vendorItems.length} vendor products`);
    } else {
      console.log('No vendor products in this order, skipping vendor notifications');
    }
  } catch (emailError) {
    // Log error but don't fail the order creation
    console.error('Failed to send order notification email to vendors:', emailError.message);
    // You might want to store this in a failed email queue for retry later
  }

  res.status(201).json(
    new ApiResponse(
      201,
      withSignedPaymentProof(order),
      'Order placed successfully'
    )
  );
});

// @desc    Test vendor email notification
// @route   POST /api/orders/test-vendor-email
// @access  Private (Admin only)
exports.testVendorEmail = catchAsync(async (req, res) => {
  // This is a test function to verify vendor email functionality
  const { orderId } = req.body;
  
  if (!orderId) {
    throw new ApiError(400, 'Order ID is required');
  }
  
  const order = await Order.findById(orderId)
    .populate({
      path: 'items.product',
      select: 'name slug images regularPrice specialOfferPrice vendor',
      populate: {
        path: 'vendor',
        select: 'name email'
      }
    });
  
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }
  
  // Filter out items that don't have vendors (admin products)
  const vendorItems = order.items.filter(item => item.product.vendor);
  
  if (vendorItems.length === 0) {
    throw new ApiError(400, 'No vendor products found in this order');
  }
  
  try {
    await sendOrderNotificationToVendors(order, vendorItems);
    console.log(`Test vendor email sent successfully for order ${orderId}`);
    
    res.status(200).json(
      new ApiResponse(
        200,
        { message: 'Vendor email sent successfully', vendorCount: vendorItems.length },
        'Vendor email test completed'
      )
    );
  } catch (error) {
    console.error('Test vendor email failed:', error.message);
    throw new ApiError(500, 'Failed to send vendor email: ' + error.message);
  }
});

// @desc    Get user's orders
// @route   GET /api/orders
// @access  Private
exports.getUserOrders = catchAsync(async (req, res) => {
  const userId = req.user._id;
  
  const orders = await Order.find({ user: userId })
    .sort({ createdAt: -1 })
    .select('orderNumber total createdAt orderStatus paymentStatus items')
    .populate({
      path: 'items.product',
      select: 'name slug images'
    });
  
  res.status(200).json(
    new ApiResponse(
      200,
      { orders },
      'Orders retrieved successfully'
    )
  );
});

// @desc    Get single order by ID
// @route   GET /api/orders/:id
// @access  Private
exports.getOrderById = catchAsync(async (req, res) => {
  const orderId = req.params.id;
  const userId = req.user._id;
  
  const order = await Order.findById(orderId)
    .populate({
      path: 'items.product',
      select: 'name slug images regularPrice specialOfferPrice'
    })
    .populate({ path: 'subOrders.items.product', select: 'name slug images' })
    .populate({ path: 'subOrders.vendor', select: 'name email' })
    .populate('user', 'name email')
    .populate('paymentVerifiedBy', 'name')
    .populate('paymentHistory.by', 'name role');
  
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }
  
  // Check if the order belongs to the user or user is admin/vendor
  if (order.user._id.toString() !== userId.toString() &&
      req.user.role !== 'admin' &&
      !(req.user.role === 'vendor' && order.vendors.includes(userId))) {
    throw new ApiError(403, 'You do not have permission to view this order');
  }
  
  res.status(200).json(
    new ApiResponse(
      200,
      { order: withSignedPaymentProof(order) },
      'Order retrieved successfully'
    )
  );
});

// @desc    Payment screenshot image for an order
// @route   GET /api/orders/:id/payment-screenshot?sig=...
// @access  Holder of a signed link from an order response (owner or admin)
exports.getPaymentScreenshot = catchAsync(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id) || !verifyPaymentProofSignature(req.params.id, req.query.sig)) {
    throw new ApiError(403, 'This link has expired. Reload the order page.');
  }
  const order = await Order.findById(req.params.id).select('paymentScreenshot');
  // Stored as "payments/<file>" (older orders: "/uploads/payments/<file>")
  const file = order?.paymentScreenshot ? path.basename(order.paymentScreenshot) : null;
  const stream = file ? await storage.readStream({ key: `payments/${file}`, visibility: 'private' }) : null;
  if (!stream) {
    throw new ApiError(404, 'Payment screenshot not found');
  }
  const ext = path.extname(file).toLowerCase();
  res.set('Content-Type', ext === '.png' ? 'image/png' : 'image/jpeg');
  res.set('Cache-Control', 'private, no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  stream.on('error', () => res.destroy());
  stream.pipe(res);
});

// What a vendor may see of an order: only their own items, no prices or
// totals, no payment data, and no customer email or phone (see details.txt:
// vendors receive orders "without pricing details").
const idOf = (v) => (v && v._id ? v._id.toString() : v ? v.toString() : '');
const toVendorOrderView = (obj, vendorId) => {
  const subOrder = (obj.subOrders || []).find(so => idOf(so.vendor) === vendorId);
  const subOrderProductIds = new Set((subOrder?.items || []).map(i => idOf(i.product)));
  const isOwnItem = (item) => subOrderProductIds.size > 0
    ? subOrderProductIds.has(idOf(item.product))
    : idOf(item.product?.vendor) === vendorId;
  const stripItem = ({ price: _price, ...rest }) => rest;
  const sd = obj.shippingDetails || {};

  return {
    _id: obj._id,
    orderNumber: obj.orderNumber,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
    orderStatus: subOrder?.status || obj.orderStatus,
    trackingNumber: subOrder?.trackingNumber || obj.trackingNumber,
    estimatedDeliveryDate: subOrder?.estimatedDeliveryDate || obj.estimatedDeliveryDate,
    paymentMethod: obj.paymentMethod,
    items: (obj.items || []).filter(isOwnItem).map(stripItem),
    subOrders: subOrder
      ? [{ vendor: subOrder.vendor, status: subOrder.status, trackingNumber: subOrder.trackingNumber,
           estimatedDeliveryDate: subOrder.estimatedDeliveryDate, items: (subOrder.items || []).map(stripItem) }]
      : [],
    vendors: [vendorId],
    shippingDetails: {
      fullName: sd.fullName,
      address: sd.address,
      city: sd.city,
      province: sd.province,
      orderNote: sd.orderNote
    }
  };
};

// @desc    Get vendor-scoped order by ID
// @route   GET /api/orders/vendor/:id
// @access  Private/Vendor
exports.getVendorOrderById = catchAsync(async (req, res) => {
  if (req.user.role !== 'vendor') {
    throw new ApiError(403, 'Not authorized');
  }
  const vendorId = req.user._id.toString();
  const order = await Order.findById(req.params.id)
    .populate({ path: 'items.product', select: 'name slug images vendor' });

  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  // Ensure vendor is part of this order
  const isVendorInOrder = (order.vendors || []).some(v => (v?._id?.toString?.() || v.toString()) === vendorId)
    || (order.subOrders || []).some(so => (so.vendor?._id?.toString?.() || so.vendor?.toString?.() || so.vendor) === vendorId);
  if (!isVendorInOrder) {
    throw new ApiError(403, 'You do not have permission to view this order');
  }

  res.status(200).json(new ApiResponse(200, toVendorOrderView(order.toObject(), vendorId), 'Order retrieved successfully'));
});

// @desc    Cancel an order
// @route   PATCH /api/orders/:id/cancel
// @access  Private
exports.cancelOrder = catchAsync(async (req, res) => {
  const orderId = req.params.id;
  const userId = req.user._id;
  const { cancelReason } = req.body;
  
  const order = await Order.findById(orderId);
  
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }
  
  // Check if the order belongs to the user or user is admin
  const isCustomer = order.user.toString() === userId.toString();
  const isAdmin = req.user.role === 'admin';
  
  if (!isCustomer && !isAdmin) {
    throw new ApiError(403, 'You do not have permission to cancel this order');
  }
  
  // Check if order can be cancelled. Customers can only cancel before the
  // order ships; admins can also cancel shipped orders (e.g. returns).
  if (['delivered', 'cancelled'].includes(order.orderStatus)) {
    throw new ApiError(400, `Order cannot be cancelled because it is ${order.orderStatus}`);
  }
  if (!isAdmin && !['pending', 'processing'].includes(order.orderStatus)) {
    throw new ApiError(400, `Order cannot be cancelled because it is ${order.orderStatus}. Please contact support.`);
  }
  
  // Determine who cancelled the order
  const cancelledBy = isAdmin ? 'admin' : 'customer';
  
  // Always cancel the whole order
  order.orderStatus = 'cancelled';
  order.cancelReason = cancelReason;
  order.cancelledAt = new Date();
  order.cancelledBy = cancelledBy;
  await order.save();
  
  // Restore product stock levels for all items (atomic; skips products
  // that don't track stock)
  for (const item of order.items) {
    await Product.updateOne(
      { _id: item.product, stock: { $type: 'number' } },
      { $inc: { stock: item.quantity } }
    );
  }
  
  // Populate product details before sending response
  await order.populate({
    path: 'items.product',
    select: 'name slug images regularPrice specialOfferPrice'
  });
  await order.populate('user', 'name email');
  
  res.status(200).json(
    new ApiResponse(
      200,
      order,
      'Order cancelled successfully'
    )
  );
});

// @desc    Update order status (Admin only)
// @route   PATCH /api/orders/:id/status
// @access  Private/Admin
exports.updateOrderStatus = catchAsync(async (req, res) => {
  const orderId = req.params.id;
  const { orderStatus, trackingNumber, estimatedDeliveryDate } = req.body;
  
  const order = await Order.findById(orderId);
  
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }
  
  // Admin-only permission
  if (req.user.role !== 'admin') {
    throw new ApiError(403, 'Only admins can update order status');
  }
  
  // Check if order is already cancelled
  if (order.orderStatus === 'cancelled') {
    throw new ApiError(400, 'Cancelled orders cannot be updated');
  }
  
  // Update whole order fields
  order.orderStatus = orderStatus;
  if (trackingNumber) order.trackingNumber = trackingNumber;
  if (estimatedDeliveryDate) order.estimatedDeliveryDate = estimatedDeliveryDate;
  
  // If marked as delivered, update payment status for pay-later orders
  if (orderStatus === 'delivered' && order.paymentMethod === 'pay-later') {
    order.paymentStatus = 'paid';
  }
  
  await order.save();
  
  // Populate product details before sending response
  await order.populate({
    path: 'items.product',
    select: 'name slug images regularPrice specialOfferPrice'
  });
  await order.populate('user', 'name email');
  
  res.status(200).json(
    new ApiResponse(
      200,
      order,
      'Order status updated successfully'
    )
  );
});

// @desc    Update payment status (Admin only)
// @route   PATCH /api/orders/:id/payment
// @access  Private/Admin
exports.updatePaymentStatus = catchAsync(async (req, res) => {
  // Only admin can update payment status
  if (req.user.role !== 'admin') {
    throw new ApiError(403, 'Only admins can update payment status');
  }
  
  const orderId = req.params.id;
  const { paymentStatus } = req.body;
  const note = typeof req.body.note === 'string' ? req.body.note.trim().slice(0, 500) : '';

  if (!PAYMENT_STATUSES.includes(paymentStatus)) {
    throw new ApiError(400, `Payment status must be one of: ${PAYMENT_STATUSES.join(', ')}`);
  }

  const order = await Order.findById(orderId);

  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  const previous = order.paymentStatus;
  if (previous === paymentStatus) {
    throw new ApiError(400, `Payment is already ${paymentStatus}`);
  }
  // Rejections, refunds and undoing a confirmed payment need a reason on record
  if (!note && (['failed', 'refunded'].includes(paymentStatus) || previous === 'paid')) {
    throw new ApiError(400, 'Please add a note explaining this change');
  }

  order.paymentStatus = paymentStatus;
  if (paymentStatus === 'paid') {
    order.paymentVerifiedBy = req.user._id;
    order.paymentVerifiedAt = new Date();
  }
  order.paymentHistory.push({ status: paymentStatus, from: previous, note, by: req.user._id, byRole: 'admin' });
  await order.save();

  // Tell the customer (confirmed / rejected / refunded). Email problems must
  // not undo the status change.
  sendPaymentStatusEmail(order, paymentStatus, note)
    .catch(err => console.error('Payment status email could not be sent:', err.message));

  // Populate product details before sending response
  await order.populate({
    path: 'items.product',
    select: 'name slug images regularPrice specialOfferPrice'
  });
  await order.populate('user', 'name email');
  await order.populate('paymentVerifiedBy', 'name');
  await order.populate('paymentHistory.by', 'name role');

  res.status(200).json(
    new ApiResponse(
      200,
      withSignedPaymentProof(order),
      'Payment status updated successfully'
    )
  );
});

// @desc    Send new payment proof after the payment was rejected
// @route   POST /api/orders/:id/payment-proof
// @access  Private (the customer who placed the order)
exports.resubmitPaymentProof = catchAsync(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new ApiError(404, 'Order not found');
  }
  const order = await Order.findById(req.params.id).select('+paymentProofHash');
  if (!order || order.user.toString() !== req.user._id.toString()) {
    throw new ApiError(404, 'Order not found');
  }
  if (order.paymentMethod !== 'pay-now') {
    throw new ApiError(400, 'This order is paid on delivery');
  }
  if (['cancelled', 'delivered'].includes(order.orderStatus)) {
    throw new ApiError(400, `This order is ${order.orderStatus}`);
  }
  if (order.paymentStatus !== 'failed') {
    throw new ApiError(400, 'New payment proof can only be sent after a payment was not confirmed');
  }

  const { paymentReference, proofHash, proofBody, proofType } = await checkPaymentProof(req, order._id);
  if (proofHash === order.paymentProofHash) {
    throw new ApiError(400, 'This is the same screenshot we already checked. Please upload a clearer or different one.');
  }

  const saved = await storage.save({
    key: storage.uniqueName(req.file.originalname, 'payments/'),
    body: proofBody,
    contentType: proofType,
    visibility: 'private'
  });

  // Only switch to "processing" if the order is still rejected and live, so
  // this can't race with the auto-cancel job or an admin change
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: 'failed', orderStatus: { $nin: ['cancelled', 'delivered'] } },
    {
      $set: {
        paymentStatus: 'processing',
        paymentScreenshot: saved.key,
        paymentReference,
        paymentProofHash: proofHash
      },
      $push: {
        paymentHistory: {
          status: 'processing',
          from: 'failed',
          note: 'New payment proof sent by customer',
          by: req.user._id,
          byRole: 'customer',
          at: new Date()
        }
      }
    },
    { new: true }
  );
  if (!updated) {
    await storage.remove({ key: saved.key, visibility: 'private' }).catch(() => {});
    throw new ApiError(409, 'This order changed while you were uploading. Please refresh and try again.');
  }
  // The rejected screenshot is no longer needed (older orders stored
  // "/uploads/payments/<file>", newer ones "payments/<file>")
  if (order.paymentScreenshot && order.paymentScreenshot !== saved.key) {
    await storage.remove({ key: `payments/${path.basename(order.paymentScreenshot)}`, visibility: 'private' }).catch(() => {});
  }

  User.find({ role: 'admin' }).select('email')
    .then(admins => sendPaymentResubmittedToAdmins(updated, admins.map(a => a.email)))
    .catch(err => console.error('Admin notification could not be sent:', err.message));

  await updated.populate({ path: 'items.product', select: 'name slug images regularPrice specialOfferPrice' });
  res.status(200).json(new ApiResponse(200, withSignedPaymentProof(updated), 'Thanks, we will check your new payment proof'));
});

// @desc    Get all orders (Admin only)
// @route   GET /api/orders/admin/all
// @access  Private/Admin
exports.getAllOrders = catchAsync(async (req, res) => {
  // Only admin can view all orders
  if (req.user.role !== 'admin') {
    throw new ApiError(403, 'Not authorized');
  }
  
  // Query parameters for filtering and pagination
  const { 
    status, 
    paymentStatus,
    startDate,
    endDate,
    search,
    page = 1,
    limit = 10
  } = req.query;
  
  // Build filter object
  const filter = {};
  
  if (status) filter.orderStatus = status;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  
  // Date range filter
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) {
      const endDateObj = new Date(endDate);
      endDateObj.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = endDateObj;
    }
  }
  
  // Search by order number
  if (search) {
    filter.orderNumber = { $regex: escapeRegex(search), $options: 'i' };
  }
  
  // Pagination
  const pageNum = parseInt(page, 10);
  const limitNum = parseInt(limit, 10);
  const skip = (pageNum - 1) * limitNum;
  
  // Get orders
  const orders = await Order.find(filter)
    .populate('user', 'name email')
    .populate({ path: 'subOrders.vendor', select: 'name email' })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum);
  
  // Get total count
  const totalOrders = await Order.countDocuments(filter);
  
  res.status(200).json(
    new ApiResponse(
      200,
      { 
        orders: orders.map(withSignedPaymentProof),
        pagination: {
          total: totalOrders,
          page: pageNum,
          limit: limitNum,
          pages: Math.ceil(totalOrders / limitNum)
        }
      },
      'Orders retrieved successfully'
    )
  );
});

// @desc    Get vendor orders
// @route   GET /api/orders/vendor
// @access  Private/Vendor
exports.getVendorOrders = catchAsync(async (req, res) => {
  // Only vendors can access this endpoint
  if (req.user.role !== 'vendor') {
    throw new ApiError(403, 'Not authorized');
  }
  
  const vendorId = req.user._id;
  
  // Query parameters for filtering and pagination
  const { 
    status,
    page = 1,
    limit = 10
  } = req.query;
  
  // Build filter object
  let filter = { vendors: vendorId };
  
  if (status) {
    // Support both legacy (parent orderStatus) and new sub-order status filter for this vendor
    filter = {
      $and: [
        { vendors: vendorId },
        {
          $or: [
            { orderStatus: status },
            { subOrders: { $elemMatch: { vendor: vendorId, status } } }
          ]
        }
      ]
    };
  }
  
  // Pagination
  const pageNum = parseInt(page, 10);
  const limitNum = parseInt(limit, 10);
  const skip = (pageNum - 1) * limitNum;
  
  // Get orders
  const orders = await Order.find(filter)
    .populate({ path: 'items.product', select: 'name slug images vendor' })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum);
  
  // Vendor-scoped view: own items only, no prices or customer contact details
  const vendorScopedOrders = orders.map(o => toVendorOrderView(o.toObject(), vendorId.toString()));

  // Get total count
  const totalOrders = await Order.countDocuments(filter);
  
  res.status(200).json(
    new ApiResponse(
      200,
      { 
        orders: vendorScopedOrders,
        pagination: {
          total: totalOrders,
          page: pageNum,
          limit: limitNum,
          pages: Math.ceil(totalOrders / limitNum)
        }
      },
      'Vendor orders retrieved successfully'
    )
  );
});
