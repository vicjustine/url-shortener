const express = require('express');
const router = express.Router();
const {
  getUrlAnalytics,
  getTopUrls,
  getGlobalStats,
} = require('../controllers/analytics.controller');

// GET /api/v1/analytics/stats — Global stats
router.get('/stats', getGlobalStats);

// GET /api/v1/analytics/top — Top URLs by clicks
router.get('/top', getTopUrls);

// GET /api/v1/analytics/:code — Analytics for a specific URL
router.get('/:code', getUrlAnalytics);

module.exports = router;
