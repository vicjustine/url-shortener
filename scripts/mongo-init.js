// MongoDB init script — runs on first container start
db = db.getSiblingDB('urlshortener');

// Create indexes
db.urls.createIndex({ shortCode: 1 }, { unique: true });
db.urls.createIndex({ createdAt: -1 });
db.urls.createIndex({ clicks: -1 });
db.urls.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
db.urls.createIndex({ isActive: 1, createdAt: -1 });

print('MongoDB initialized: indexes created on urlshortener.urls');
