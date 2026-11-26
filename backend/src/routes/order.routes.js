const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth.middleware');
const { protectVendor, authorizeVendor } = require('../middleware/vendorAuth.middleware');
const orderController = require('../controllers/order.controller');
const multer = require('multer');
const path = require('path');

const { ensurePaymentUploadDir } = require('../config/paymentUploads');

// Payment screenshots are stored privately (see config/paymentUploads.js)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    try {
      cb(null, ensurePaymentUploadDir());
    } catch (error) {
      console.error('Error ensuring payment upload directory:', error);
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    // Random name; only the (already validated) extension is kept
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, `${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const extname = ['.jpg', '.jpeg', '.png'].includes(path.extname(file.originalname).toLowerCase());
    const mimetype = ['image/jpeg', 'image/png'].includes(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only .png, .jpg and .jpeg format allowed!'));
    }
  }
});

// Customer routes
router.post('/', protect, upload.single('paymentScreenshot'), orderController.createOrder);
router.get('/', protect, orderController.getUserOrders);

// Vendor routes MUST come before any '/:id' routes to avoid path conflicts
router.get('/vendor', protectVendor, authorizeVendor('vendor'), orderController.getVendorOrders);
router.get('/vendor/:id', protectVendor, authorizeVendor('vendor'), orderController.getVendorOrderById);

// Customer routes with id params
router.get('/:id', protect, orderController.getOrderById);
// Payment proof image: authorised by the signed link in the order response
router.get('/:id/payment-screenshot', orderController.getPaymentScreenshot);
router.patch('/:id/cancel', protect, orderController.cancelOrder);

// Admin routes
router.get('/admin/all', protect, authorize('admin'), orderController.getAllOrders);
router.patch('/:id/payment', protect, authorize('admin'), orderController.updatePaymentStatus);

// Admin-only status update route
router.patch('/:id/status', protect, authorize('admin'), orderController.updateOrderStatus);

// Test route for vendor email (Admin only)
router.post('/test-vendor-email', protect, authorize('admin'), orderController.testVendorEmail);

module.exports = router;
