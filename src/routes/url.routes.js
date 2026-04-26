const express = require('express');
const router = express.Router();
const { createUrl, getUrlInfo, deleteUrl, listUrls } = require('../controllers/url.controller');
const { createUrlLimiter } = require('../middleware/rateLimiter');

// POST /api/v1/urls — Create short URL
router.post('/', createUrlLimiter, createUrl);

// GET /api/v1/urls — List all active URLs (paginated)
router.get('/', listUrls);

// GET /api/v1/urls/:code — Get info about a specific short URL
router.get('/:code', getUrlInfo);

// DELETE /api/v1/urls/:code — Deactivate a short URL
router.delete('/:code', deleteUrl);

module.exports = router;
