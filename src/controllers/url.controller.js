const Url = require('../models/url.model');
const { getCache, setCache, deleteCache } = require('../services/cache');
const { generateUniqueCode, validateAlias } = require('../utils/hashGenerator');
const { validateCreateUrl } = require('../utils/validators');
const logger = require('../utils/logger');
const {
  urlsCreated,
  redirectsTotal,
  cacheHitsTotal,
  cacheMissesTotal,
} = require('../middleware/metrics');

// ─── Create Short URL ────────────────────────────────────────────────────────

async function createUrl(req, res) {
  const { error, value } = validateCreateUrl(req.body);
  if (error) {
    return res.status(400).json({
      error: 'Validation failed',
      details: error.details.map((d) => d.message),
    });
  }

  const { originalUrl, customAlias, ttlDays, createdBy } = value;

  let shortCode;

  if (customAlias) {
    const { valid, reason } = validateAlias(customAlias);
    if (!valid) return res.status(400).json({ error: reason });

    const existing = await Url.findOne({ shortCode: customAlias.toLowerCase() });
    if (existing) return res.status(409).json({ error: 'Custom alias already taken' });

    shortCode = customAlias.toLowerCase();
  } else {
    shortCode = await generateUniqueCode();
  }

  const expiresAt = ttlDays
    ? new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000)
    : undefined;

  const urlDoc = await Url.create({
    originalUrl,
    shortCode,
    customAlias: customAlias || null,
    createdBy: createdBy || req.ip,
    ...(expiresAt && { expiresAt }),
  });

  // Warm the cache immediately
  await setCache(`url:${shortCode}`, {
    originalUrl,
    isActive: true,
    expiresAt: urlDoc.expiresAt,
  });

  urlsCreated.inc();

  logger.info(`Created short URL: ${shortCode} → ${originalUrl}`);

  return res.status(201).json({
    shortCode,
    shortUrl: urlDoc.shortUrl,
    originalUrl,
    expiresAt: urlDoc.expiresAt,
    createdAt: urlDoc.createdAt,
  });
}

// ─── Redirect ────────────────────────────────────────────────────────────────

async function redirectUrl(req, res) {
  const { code } = req.params;
  const cacheKey = `url:${code}`;

  // 1. Try Redis cache first
  const cached = await getCache(cacheKey);

  if (cached) {
    cacheHitsTotal.inc();
    redirectsTotal.inc({ source: 'cache' });

    // Async analytics update (fire-and-forget)
    recordClick(code, req).catch((err) =>
      logger.warn('Async click record failed:', err.message)
    );

    return res.redirect(301, cached.originalUrl);
  }

  cacheMissesTotal.inc();

  // 2. Fallback to MongoDB
  const urlDoc = await Url.findOne({ shortCode: code, isActive: true });

  if (!urlDoc) {
    return res.status(404).json({ error: 'Short URL not found or expired' });
  }

  if (urlDoc.expiresAt && urlDoc.expiresAt < new Date()) {
    await Url.updateOne({ shortCode: code }, { isActive: false });
    return res.status(410).json({ error: 'This short URL has expired' });
  }

  // Repopulate cache
  await setCache(cacheKey, {
    originalUrl: urlDoc.originalUrl,
    isActive: true,
    expiresAt: urlDoc.expiresAt,
  });

  redirectsTotal.inc({ source: 'db' });

  recordClick(code, req).catch((err) =>
    logger.warn('Async click record failed:', err.message)
  );

  return res.redirect(301, urlDoc.originalUrl);
}

// ─── Get URL Info ─────────────────────────────────────────────────────────────

async function getUrlInfo(req, res) {
  const { code } = req.params;
  const urlDoc = await Url.findOne({ shortCode: code });

  if (!urlDoc) return res.status(404).json({ error: 'Short URL not found' });

  return res.json({
    shortCode: urlDoc.shortCode,
    shortUrl: urlDoc.shortUrl,
    originalUrl: urlDoc.originalUrl,
    clicks: urlDoc.clicks,
    isActive: urlDoc.isActive,
    expiresAt: urlDoc.expiresAt,
    createdAt: urlDoc.createdAt,
    updatedAt: urlDoc.updatedAt,
  });
}

// ─── Delete URL ───────────────────────────────────────────────────────────────

async function deleteUrl(req, res) {
  const { code } = req.params;
  const urlDoc = await Url.findOneAndUpdate(
    { shortCode: code },
    { isActive: false },
    { new: true }
  );

  if (!urlDoc) return res.status(404).json({ error: 'Short URL not found' });

  await deleteCache(`url:${code}`);

  logger.info(`Deactivated short URL: ${code}`);
  return res.json({ message: 'Short URL deactivated successfully' });
}

// ─── List URLs ────────────────────────────────────────────────────────────────

async function listUrls(req, res) {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 20, 100);
  const skip = (page - 1) * limit;

  const [urls, total] = await Promise.all([
    Url.find({ isActive: true })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Url.countDocuments({ isActive: true }),
  ]);

  return res.json({
    urls: urls.map((u) => ({
      shortCode: u.shortCode,
      shortUrl: `${process.env.BASE_URL || 'http://localhost:3000'}/${u.shortCode}`,
      originalUrl: u.originalUrl,
      clicks: u.clicks,
      expiresAt: u.expiresAt,
      createdAt: u.createdAt,
    })),
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function recordClick(code, req) {
  await Url.updateOne(
    { shortCode: code },
    {
      $inc: { clicks: 1 },
      $push: {
        clickHistory: {
          $each: [
            {
              ip: req.ip,
              userAgent: req.headers['user-agent'] || '',
              referer: req.headers['referer'] || '',
              timestamp: new Date(),
            },
          ],
          $slice: -1000, // Keep last 1000 clicks per URL
        },
      },
    }
  );
}

module.exports = { createUrl, redirectUrl, getUrlInfo, deleteUrl, listUrls };
