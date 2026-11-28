const express = require('express');
const { protect, authorize } = require('../middleware/auth.middleware');
const c = require('../controllers/showcase.controller');

const router = express.Router();

// Storefront
router.get('/', c.getPublicShowcase);

// Admin
router.get('/admin', protect, authorize('admin'), c.getAdminShowcase);
router.post('/', protect, authorize('admin'), c.createShowcase);
router.put('/:id', protect, authorize('admin'), c.updateShowcase);
router.delete('/:id', protect, authorize('admin'), c.deleteShowcase);

module.exports = router;
