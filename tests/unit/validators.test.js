const { validateCreateUrl } = require('../../src/utils/validators');

describe('validateCreateUrl', () => {
  test('accepts valid URL', () => {
    const { error } = validateCreateUrl({ originalUrl: 'https://example.com' });
    expect(error).toBeUndefined();
  });

  test('rejects missing originalUrl', () => {
    const { error } = validateCreateUrl({});
    expect(error).toBeDefined();
    expect(error.details[0].message).toMatch(/required/);
  });

  test('rejects non-HTTP URL', () => {
    const { error } = validateCreateUrl({ originalUrl: 'ftp://files.example.com' });
    expect(error).toBeDefined();
  });

  test('rejects plain string as URL', () => {
    const { error } = validateCreateUrl({ originalUrl: 'not-a-url' });
    expect(error).toBeDefined();
  });

  test('accepts URL with custom alias and ttl', () => {
    const { error, value } = validateCreateUrl({
      originalUrl: 'https://example.com',
      customAlias: 'mylink',
      ttlDays: 7,
    });
    expect(error).toBeUndefined();
    expect(value.ttlDays).toBe(7);
  });

  test('rejects ttlDays above max', () => {
    const { error } = validateCreateUrl({
      originalUrl: 'https://example.com',
      ttlDays: 400,
    });
    expect(error).toBeDefined();
  });
});
