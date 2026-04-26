const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { getCache } = require('../services/cache');

router.get('/', async (req, res) => {
  const mongoStatus = mongoose.connection.readyState === 1 ? 'ok' : 'down';

  let redisStatus = 'down';
  try {
    await getCache('__health__');
    redisStatus = 'ok';
  } catch {
    redisStatus = 'down';
  }

  const healthy = mongoStatus === 'ok' && redisStatus === 'ok';

  return res.status(healthy ? 200 : 503).json({
    status: healthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    services: {
      mongodb: mongoStatus,
      redis: redisStatus,
    },
    uptime: Math.floor(process.uptime()),
    memoryMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
  });
});

module.exports = router;
