const rateLimit = require('express-rate-limit');

const createUrlLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests. Please slow down.',
    retryAfter: 'See Retry-After header',
  },
  keyGenerator: (req) => req.ip,
});

const redirectLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many redirect requests' },
});

module.exports = { createUrlLimiter, redirectLimiter };
