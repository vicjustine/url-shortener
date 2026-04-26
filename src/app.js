const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const compression = require('compression');
const { metricsMiddleware } = require('./middleware/metrics');
const { errorHandler } = require('./middleware/errorHandler');
const urlRoutes = require('./routes/url.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const metricsRoutes = require('./routes/metrics.routes');
const healthRoutes = require('./routes/health.routes');

const app = express();

// Security & performance
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '10kb' }));
app.use(morgan('combined'));
app.use(metricsMiddleware);

// Routes
app.use('/api/v1/urls', urlRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/metrics', metricsRoutes);
app.use('/health', healthRoutes);

// Redirect shortcode (root level for clean URLs)
const { redirectUrl } = require('./controllers/url.controller');
app.get('/:code', redirectUrl);

// 404 fallback
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use(errorHandler);

module.exports = app;
