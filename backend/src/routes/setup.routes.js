const express = require('express');
const { getSetupStatus, createFirstAdmin } = require('../controllers/setup.controller');

const router = express.Router();

// First-run setup (see controllers/setup.controller.js)
router.get('/status', getSetupStatus);
router.post('/admin', createFirstAdmin);

module.exports = router;
