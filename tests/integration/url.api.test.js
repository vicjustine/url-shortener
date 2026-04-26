/**
 * Integration tests for URL Shortener API
 *
 * These tests require running MongoDB and Redis instances.
 * For CI, use docker-compose -f docker-compose.test.yml up -d
 * before running: npm run test:integration
 */

const request = require('supertest');

// Mock Redis and Mongoose to avoid needing real services in unit CI
jest.mock('../../src/services/cache', () => ({
  connectRedis: jest.fn().mockResolvedValue(undefined),
  disconnectRedis: jest.fn().mockResolvedValue(undefined),
  getCache: jest.fn().mockResolvedValue(null),
  setCache: jest.fn().mockResolvedValue(undefined),
  deleteCache: jest.fn().mockResolvedValue(undefined),
  incrementCache: jest.fn().mockResolvedValue(1),
}));

jest.mock('../../src/services/database', () => ({
  connectMongo: jest.fn().mockResolvedValue(undefined),
  disconnectMongo: jest.fn().mockResolvedValue(undefined),
}));

// Mock the Url model
jest.mock('../../src/models/url.model', () => {
  const mockUrl = {
    shortCode: 'abc1234',
    originalUrl: 'https://example.com',
    shortUrl: 'http://localhost:3000/abc1234',
    clicks: 0,
    isActive: true,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const MockModel = jest.fn().mockImplementation(() => ({
    ...mockUrl,
    save: jest.fn().mockResolvedValue(mockUrl),
  }));

  MockModel.create = jest.fn().mockResolvedValue({ ...mockUrl, shortUrl: 'http://localhost:3000/abc1234' });
  MockModel.findOne = jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });
  MockModel.find = jest.fn().mockReturnValue({
    sort: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    lean: jest.fn().mockResolvedValue([mockUrl]),
  });
  MockModel.countDocuments = jest.fn().mockResolvedValue(1);
  MockModel.findOneAndUpdate = jest.fn().mockResolvedValue(mockUrl);
  MockModel.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });
  MockModel.aggregate = jest.fn().mockResolvedValue([{ total: 100 }]);

  return MockModel;
});

const app = require('../../src/app');

describe('URL Shortener API', () => {
  describe('POST /api/v1/urls', () => {
    it('should return 400 for missing originalUrl', async () => {
      const res = await request(app).post('/api/v1/urls').send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validation failed');
    });

    it('should return 400 for invalid URL', async () => {
      const res = await request(app)
        .post('/api/v1/urls')
        .send({ originalUrl: 'not-a-url' });
      expect(res.status).toBe(400);
    });

    it('should create a short URL successfully', async () => {
      const res = await request(app)
        .post('/api/v1/urls')
        .send({ originalUrl: 'https://example.com' });
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('shortCode');
      expect(res.body).toHaveProperty('shortUrl');
      expect(res.body).toHaveProperty('originalUrl', 'https://example.com');
    });
  });

  describe('GET /health', () => {
    it('should return a health status object', async () => {
      const res = await request(app).get('/health');
      expect([200, 503]).toContain(res.status);
      expect(res.body).toHaveProperty('status');
      expect(res.body).toHaveProperty('services');
    });
  });

  describe('GET /api/v1/urls', () => {
    it('should return paginated URL list', async () => {
      const res = await request(app).get('/api/v1/urls');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('urls');
      expect(res.body).toHaveProperty('pagination');
    });
  });

  describe('GET /api/v1/analytics/stats', () => {
    it('should return global stats', async () => {
      const res = await request(app).get('/api/v1/analytics/stats');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('totalClicks');
    });
  });
});
