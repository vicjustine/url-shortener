const Url = require('../models/url.model');

async function getUrlAnalytics(req, res) {
  const { code } = req.params;

  const urlDoc = await Url.findOne({ shortCode: code }).select('+clickHistory');

  if (!urlDoc) return res.status(404).json({ error: 'Short URL not found' });

  const history = urlDoc.clickHistory || [];

  // Clicks over time (last 30 days, grouped by day)
  const now = new Date();
  const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

  const clicksByDay = {};
  const referers = {};
  const userAgents = {};

  for (const click of history) {
    if (click.timestamp >= thirtyDaysAgo) {
      const day = click.timestamp.toISOString().split('T')[0];
      clicksByDay[day] = (clicksByDay[day] || 0) + 1;
    }
    if (click.referer) {
      referers[click.referer] = (referers[click.referer] || 0) + 1;
    }
    const ua = parseUserAgent(click.userAgent);
    userAgents[ua] = (userAgents[ua] || 0) + 1;
  }

  const topReferers = Object.entries(referers)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([referer, count]) => ({ referer, count }));

  const browserBreakdown = Object.entries(userAgents)
    .sort((a, b) => b[1] - a[1])
    .map(([browser, count]) => ({ browser, count }));

  return res.json({
    shortCode: urlDoc.shortCode,
    shortUrl: urlDoc.shortUrl,
    originalUrl: urlDoc.originalUrl,
    totalClicks: urlDoc.clicks,
    isActive: urlDoc.isActive,
    createdAt: urlDoc.createdAt,
    expiresAt: urlDoc.expiresAt,
    analytics: {
      clicksLast30Days: clicksByDay,
      topReferers,
      browserBreakdown,
    },
  });
}

async function getTopUrls(req, res) {
  const limit = Math.min(parseInt(req.query.limit) || 10, 50);

  const urls = await Url.find({ isActive: true })
    .sort({ clicks: -1 })
    .limit(limit)
    .select('shortCode originalUrl clicks createdAt expiresAt')
    .lean();

  return res.json({
    urls: urls.map((u) => ({
      shortCode: u.shortCode,
      shortUrl: `${process.env.BASE_URL || 'http://localhost:3000'}/${u.shortCode}`,
      originalUrl: u.originalUrl,
      clicks: u.clicks,
      createdAt: u.createdAt,
    })),
  });
}

async function getGlobalStats(req, res) {
  const [totalUrls, totalActive, totalClicksResult] = await Promise.all([
    Url.countDocuments(),
    Url.countDocuments({ isActive: true }),
    Url.aggregate([{ $group: { _id: null, total: { $sum: '$clicks' } } }]),
  ]);

  return res.json({
    totalUrls,
    activeUrls: totalActive,
    totalClicks: totalClicksResult[0]?.total || 0,
  });
}

function parseUserAgent(ua = '') {
  if (!ua) return 'Unknown';
  if (/chrome/i.test(ua)) return 'Chrome';
  if (/firefox/i.test(ua)) return 'Firefox';
  if (/safari/i.test(ua)) return 'Safari';
  if (/edge/i.test(ua)) return 'Edge';
  if (/curl/i.test(ua)) return 'cURL';
  if (/postman/i.test(ua)) return 'Postman';
  return 'Other';
}

module.exports = { getUrlAnalytics, getTopUrls, getGlobalStats };
