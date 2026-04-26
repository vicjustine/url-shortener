# 🔗 URL Shortener

A high-performance, production-ready URL shortening service inspired by Bit.ly — built with **Node.js**, **Express**, **Redis**, **MongoDB**, **Docker**, and **NGINX**.

Designed for scalability, fault tolerance, and observability.

---

## Architecture

```
Client → NGINX (Load Balancer)
             ↓
     ┌───────┴───────┐
   App:1           App:N        ← Horizontally scaled Node.js instances
     │               │
  Redis Cache    Redis Cache    ← Shared Redis for sub-millisecond lookups
       └───────┬───────┘
            MongoDB             ← Persistent URL storage + analytics
```

### Request Flow

1. **Redirect request** arrives at NGINX
2. NGINX routes via `least_conn` to an available app instance
3. App checks **Redis cache** first (~1ms lookup)
4. On cache miss, falls back to **MongoDB** and repopulates cache
5. Click analytics recorded **asynchronously** (non-blocking)

---

## Features

- ⚡ **Redis caching** — sub-millisecond redirect lookups
- 🔀 **NGINX load balancing** — horizontal scaling with `least_conn` strategy
- 🔒 **Rate limiting** — per-IP limits via express-rate-limit + NGINX zones
- 📊 **Analytics** — click tracking, referer stats, browser breakdown, time-series
- 🔑 **Custom aliases** — user-defined short codes with collision prevention
- ⏰ **URL expiry** — TTL-based expiration via MongoDB TTL index + soft delete
- 📈 **Prometheus metrics** — latency histograms, cache hit/miss rates, redirect counters
- 🐳 **Docker Compose** — one-command local deployment with all services
- ✅ **Test suite** — unit + integration tests with mocking

---

## Quick Start

### Prerequisites

- Docker & Docker Compose
- Node.js 18+ (for local dev)

### Run with Docker (recommended)

```bash
# Clone the repo
git clone https://github.com/YOUR_USERNAME/url-shortener.git
cd url-shortener

# Copy and configure environment
cp .env.example .env

# Start all services (NGINX + 3 app replicas + MongoDB + Redis)
docker-compose up --scale app=3 --build

# Service is now running at http://localhost
```

### Run Locally (development)

```bash
npm install
cp .env.example .env
# Edit .env to point MONGO_URI and REDIS_HOST to localhost
npm run dev
```

---

## API Reference

### Create Short URL

```http
POST /api/v1/urls
Content-Type: application/json

{
  "originalUrl": "https://example.com/very/long/path?with=params",
  "customAlias": "my-link",   // optional
  "ttlDays": 30               // optional, default 30
}
```

**Response `201`:**
```json
{
  "shortCode": "my-link",
  "shortUrl": "http://localhost/my-link",
  "originalUrl": "https://example.com/very/long/path?with=params",
  "expiresAt": "2025-02-01T00:00:00.000Z",
  "createdAt": "2025-01-01T00:00:00.000Z"
}
```

---

### Redirect (Core Feature)

```http
GET /:code
```

Returns `301 Redirect` to the original URL. Served from Redis cache whenever possible.

---

### Get URL Info

```http
GET /api/v1/urls/:code
```

---

### List URLs

```http
GET /api/v1/urls?page=1&limit=20
```

---

### Delete / Deactivate URL

```http
DELETE /api/v1/urls/:code
```

---

### Analytics for a URL

```http
GET /api/v1/analytics/:code
```

**Response:**
```json
{
  "shortCode": "abc1234",
  "totalClicks": 1532,
  "analytics": {
    "clicksLast30Days": { "2025-01-01": 43, "2025-01-02": 67 },
    "topReferers": [{ "referer": "https://twitter.com", "count": 400 }],
    "browserBreakdown": [{ "browser": "Chrome", "count": 900 }]
  }
}
```

---

### Global Stats

```http
GET /api/v1/analytics/stats
```

### Top URLs

```http
GET /api/v1/analytics/top?limit=10
```

### Health Check

```http
GET /health
```

### Prometheus Metrics

```http
GET /metrics
```

---

## Scaling

```bash
# Scale to 5 app instances behind NGINX
docker-compose up --scale app=5

# NGINX uses least_conn — distributes load to instance with fewest active connections
```

---

## Configuration

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | App port |
| `MONGO_URI` | `mongodb://mongo:27017/urlshortener` | MongoDB connection string |
| `REDIS_HOST` | `redis` | Redis hostname |
| `REDIS_TTL` | `86400` | Cache TTL in seconds (24h) |
| `RATE_LIMIT_MAX` | `100` | Max requests per window per IP |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limit window in ms |
| `DEFAULT_TTL_DAYS` | `30` | URL expiry in days |
| `HASH_LENGTH` | `7` | Short code length |
| `BASE_URL` | `http://localhost:3000` | Public base URL for short links |

---

## Testing

```bash
npm test               # All tests with coverage
npm run test:unit      # Unit tests only
npm run test:integration  # Integration tests (mocked services)
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20 LTS |
| Framework | Express.js |
| Cache | Redis 7 (allkeys-lru eviction) |
| Database | MongoDB 7 (with TTL index) |
| Reverse proxy | NGINX (least_conn load balancing) |
| Containerization | Docker + Docker Compose |
| Metrics | Prometheus (`prom-client`) |
| Logging | Winston |
| Validation | Joi |
| Testing | Jest + Supertest |

---

## Project Structure

```
url-shortener/
├── src/
│   ├── server.js           # Entry point + graceful shutdown
│   ├── app.js              # Express app + middleware setup
│   ├── controllers/
│   │   ├── url.controller.js       # Create, redirect, list, delete
│   │   └── analytics.controller.js # Click analytics + stats
│   ├── middleware/
│   │   ├── metrics.js      # Prometheus counters + histograms
│   │   ├── rateLimiter.js  # express-rate-limit config
│   │   └── errorHandler.js # Global error handler
│   ├── models/
│   │   └── url.model.js    # Mongoose schema + indexes
│   ├── routes/
│   │   ├── url.routes.js
│   │   ├── analytics.routes.js
│   │   ├── metrics.routes.js
│   │   └── health.routes.js
│   ├── services/
│   │   ├── database.js     # MongoDB connection
│   │   └── cache.js        # Redis client + helpers
│   └── utils/
│       ├── hashGenerator.js  # nanoid-based unique code generation
│       ├── validators.js     # Joi schema validation
│       └── logger.js         # Winston logger
├── nginx/
│   └── nginx.conf          # Load balancer + rate limiting
├── scripts/
│   └── mongo-init.js       # DB initialization + indexes
├── tests/
│   ├── unit/
│   └── integration/
├── Dockerfile
├── docker-compose.yml
└── .env.example
```

---

## License

MIT
