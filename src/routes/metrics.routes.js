const express = require('express');
const router = express.Router();
const { registry } = require('../middleware/metrics');

router.get('/', async (req, res) => {
  res.set('Content-Type', registry.contentType);
  const metrics = await registry.metrics();
  res.end(metrics);
});

module.exports = router;
