const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const flashDealController = require('../controllers/flashDeal.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

// Images are held in memory and saved by the controller through
// services/storage.service.js (local disk or S3-compatible storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    // Accept only image files with an image extension
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.mimetype.startsWith('image/') && ['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// ====== PUBLIC ROUTES ======
// Get all active flash deals (with pagination and filters)
router.get('/', flashDealController.getActiveFlashDeals);

// Get flash deal categories
router.get('/categories', flashDealController.getCategories);

// Get single flash deal details
router.get('/:id', flashDealController.getFlashDealById);

// ====== ADMIN ROUTES ======
// Admin listing (all deals with filters)
router.get('/admin/list', protect, authorize('admin'), flashDealController.getFlashDealsAdmin);

// Create flash deal with file upload
router.post('/', protect, authorize('admin'), upload.single('productImage'), flashDealController.createFlashDeal);

// Update flash deal with file upload
router.put('/:id', protect, authorize('admin'), upload.single('productImage'), flashDealController.updateFlashDeal);

// Delete flash deal
router.delete('/:id', protect, authorize('admin'), flashDealController.deleteFlashDeal);

module.exports = router;
