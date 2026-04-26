const { customAlphabet } = require('nanoid');
const Url = require('../models/url.model');

// Custom alphabet — avoids visually confusing characters (0, O, l, I)
const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ';
const HASH_LENGTH = parseInt(process.env.HASH_LENGTH) || 7;

const generateId = customAlphabet(ALPHABET, HASH_LENGTH);

/**
 * Generate a unique short code, ensuring no collision in MongoDB.
 * Retries up to 5 times before throwing.
 */
async function generateUniqueCode(retries = 5) {
  for (let attempt = 0; attempt < retries; attempt++) {
    const code = generateId();
    const exists = await Url.findOne({ shortCode: code }).lean();
    if (!exists) return code;
  }
  throw new Error('Failed to generate unique short code after multiple attempts');
}

/**
 * Validate a custom alias provided by the user.
 */
function validateAlias(alias) {
  const min = parseInt(process.env.MIN_CUSTOM_ALIAS_LENGTH) || 3;
  const max = parseInt(process.env.MAX_CUSTOM_ALIAS_LENGTH) || 30;
  const regex = /^[a-zA-Z0-9_-]+$/;

  if (alias.length < min || alias.length > max) {
    return { valid: false, reason: `Alias must be ${min}–${max} characters` };
  }
  if (!regex.test(alias)) {
    return { valid: false, reason: 'Alias can only contain letters, numbers, hyphens, and underscores' };
  }
  return { valid: true };
}

module.exports = { generateUniqueCode, validateAlias };
