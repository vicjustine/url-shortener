Here it is:

---

```markdown
# url-shortener

URL shortening service built with Node.js, Redis, MongoDB, Docker, and NGINX. Redis sits in front of MongoDB so redirects are served from memory when possible. NGINX load balances across however many app instances you spin up.

Wrote this to explore how a service like Bit.ly handles scale — caching, TTL-based expiry, per-IP rate limiting, and click analytics without blocking the redirect path.

---

## How it works

```
Client → NGINX (least_conn load balancer)
              ↓
    ┌─────────┴─────────┐
  app:1    ...    app:N
    │                   │
    └────── Redis ───────┘   ← shared cache, ~1ms lookups
               │
            MongoDB          ← persistent storage, analytics
```

On every redirect:
1. Check Redis first. If the key exists → redirect immediately, record click async
2. On cache miss → query MongoDB, repopulate cache, then redirect
3. Click analytics are written fire-and-forget so they never block the response

---

## Stack

| | |
|---|---|
| Runtime | Node.js 20 |
| Framework | Express |
| Cache | Redis 7 (`allkeys-lru`) |
| Database | MongoDB 7 |
| Reverse proxy | NGINX |
| Metrics | prom-client (Prometheus) |
| Validation | Joi |
| Logging | Winston |
| Tests | Jest + Supertest |

---

## Getting started

Requires Docker and Docker Compose.

```bash
git clone https://github.com/vicjustine/url-shortener.git
cd url-shortener
cp .env.example .env
docker-compose up --build
```

Service is available at `http://localhost`.

To run multiple app instances behind NGINX:

```bash
docker-compose up --scale app=3 --build
```

**Local dev (no Docker):**

```bash
npm install
cp .env.example .env
# Update MONGO_URI and REDIS_HOST in .env to point to localhost
npm run dev
```

---

## API

### `POST /api/v1/urls` — create a short URL

```json
{
  "originalUrl": "https://example.com/some/long/path",
  "customAlias": "my-link",
  "ttlDays": 30
}
```

`customAlias` and `ttlDays` are optional. Default TTL is 30 days.

Response `201`:

```json
{
  "shortCode": "my-link",
  "shortUrl": "http://localhost/my-link",
  "originalUrl": "https://example.com/some/long/path",
  "expiresAt": "2025-02-01T00:00:00.000Z",
  "createdAt": "2025-01-01T00:00:00.000Z"
}
```

---

### `GET /:code` — redirect

Returns `301`. Served from Redis whenever the key is warm.

---

### `GET /api/v1/urls/:code` — URL info

Returns metadata without redirecting.

---

### `GET /api/v1/urls?page=1&limit=20` — list all active URLs

---

### `DELETE /api/v1/urls/:code` — deactivate a URL

Soft delete — sets `isActive: false` and removes the Redis key.

---

### `GET /api/v1/analytics/:code` — click analytics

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

### `GET /api/v1/analytics/stats` — global stats

### `GET /api/v1/analytics/top?limit=10` — top URLs by clicks

### `GET /health` — dependency health check (MongoDB + Redis)

### `GET /metrics` — Prometheus metrics endpoint

---

## Configuration

Copy `.env.example` to `.env` and edit as needed.

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3000` | App port |
| `MONGO_URI` | `mongodb://mongo:27017/urlshortener` | |
| `REDIS_HOST` | `redis` | Use `localhost` outside Docker |
| `REDIS_TTL` | `86400` | Cache TTL in seconds |
| `RATE_LIMIT_MAX` | `100` | Requests per window per IP |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limit window |
| `DEFAULT_TTL_DAYS` | `30` | URL expiry |
| `HASH_LENGTH` | `7` | Length of generated short codes |
| `BASE_URL` | `http://localhost:3000` | Included in API responses |

---

## Tests

```bash
npm test                  # all tests + coverage
npm run test:unit         # unit tests only
npm run test:integration  # integration tests (services are mocked)
```

---

## Project layout

```
url-shortener/
├── src/
│   ├── server.js
│   ├── app.js
│   ├── controllers/
│   │   ├── url.controller.js
│   │   └── analytics.controller.js
│   ├── middleware/
│   │   ├── metrics.js
│   │   ├── rateLimiter.js
│   │   └── errorHandler.js
│   ├── models/
│   │   └── url.model.js
│   ├── routes/
│   │   ├── url.routes.js
│   │   ├── analytics.routes.js
│   │   ├── metrics.routes.js
│   │   └── health.routes.js
│   ├── services/
│   │   ├── database.js
│   │   └── cache.js
│   └── utils/
│       ├── hashGenerator.js
│       ├── validators.js
│       └── logger.js
├── nginx/
│   └── nginx.conf
├── scripts/
│   └── mongo-init.js
├── tests/
│   ├── unit/
│   └── integration/
├── Dockerfile
├── docker-compose.yml
└── .env.example
```

---

## Notes

- Short codes use a custom alphabet that removes visually ambiguous characters (`0`, `O`, `I`, `l`)
- Click history per URL is capped at 1000 entries using MongoDB's `$slice`
- MongoDB TTL index handles hard expiry; app-level `isActive` flag handles soft delete
- NGINX is configured with two rate-limit zones: 100 req/min for API endpoints, 300 req/min for redirects
- Graceful shutdown handles SIGTERM/SIGINT — closes the HTTP server and both DB connections before exiting

---

MIT
```
