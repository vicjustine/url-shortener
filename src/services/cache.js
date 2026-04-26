const { createClient } = require('redis');
const logger = require('../utils/logger');

let client = null;

async function connectRedis() {
  const host = process.env.REDIS_HOST || 'localhost';
  const port = process.env.REDIS_PORT || 6379;

  client = createClient({
    socket: { host, port: parseInt(port) },
    // Add password if needed: password: process.env.REDIS_PASSWORD
  });

  client.on('connect', () => logger.info('Redis connected'));
  client.on('error', (err) => logger.error('Redis error:', err));
  client.on('reconnecting', () => logger.warn('Redis reconnecting...'));

  await client.connect();
}

async function disconnectRedis() {
  if (client) {
    await client.quit();
    logger.info('Redis disconnected cleanly');
  }
}

function getClient() {
  if (!client || !client.isOpen) {
    throw new Error('Redis client not connected');
  }
  return client;
}

async function getCache(key) {
  try {
    const value = await getClient().get(key);
    return value ? JSON.parse(value) : null;
  } catch (err) {
    logger.warn(`Cache GET failed for key "${key}":`, err.message);
    return null;
  }
}

async function setCache(key, value, ttlSeconds) {
  try {
    const ttl = ttlSeconds || parseInt(process.env.REDIS_TTL) || 86400;
    await getClient().setEx(key, ttl, JSON.stringify(value));
  } catch (err) {
    logger.warn(`Cache SET failed for key "${key}":`, err.message);
  }
}

async function deleteCache(key) {
  try {
    await getClient().del(key);
  } catch (err) {
    logger.warn(`Cache DEL failed for key "${key}":`, err.message);
  }
}

async function incrementCache(key) {
  try {
    return await getClient().incr(key);
  } catch (err) {
    logger.warn(`Cache INCR failed for key "${key}":`, err.message);
    return null;
  }
}

module.exports = {
  connectRedis,
  disconnectRedis,
  getCache,
  setCache,
  deleteCache,
  incrementCache,
};
