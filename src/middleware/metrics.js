const client = require('prom-client');

// Enable default metrics (CPU, memory, event loop, etc.)
client.collectDefaultMetrics({ prefix: 'urlshortener_' });

// ─── Custom Metrics ───────────────────────────────────────────────────────────

const urlsCreated = new client.Counter({
  name: 'urlshortener_urls_created_total',
  help: 'Total number of short URLs created',
});

const redirectsTotal = new client.Counter({
  name: 'urlshortener_redirects_total',
  help: 'Total number of redirects served',
  labelNames: ['source'], // 'cache' | 'db'
});

const cacheHitsTotal = new client.Counter({
  name: 'urlshortener_cache_hits_total',
  help: 'Total Redis cache hits',
});

const cacheMissesTotal = new client.Counter({
  name: 'urlshortener_cache_misses_total',
  help: 'Total Redis cache misses',
});

const httpRequestDuration = new client.Histogram({
  name: 'urlshortener_http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 2, 5],
});

// ─── Middleware ───────────────────────────────────────────────────────────────

function metricsMiddleware(req, res, next) {
  const start = process.hrtime();

  res.on('finish', () => {
    const [seconds, nanoseconds] = process.hrtime(start);
    const duration = seconds + nanoseconds / 1e9;

    httpRequestDuration.observe(
      {
        method: req.method,
        route: req.route?.path || req.path,
        status_code: res.statusCode,
      },
      duration
    );
  });

  next();
}

module.exports = {
  metricsMiddleware,
  urlsCreated,
  redirectsTotal,
  cacheHitsTotal,
  cacheMissesTotal,
  httpRequestDuration,
  registry: client.register,
};
