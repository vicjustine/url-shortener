const { validateAlias } = require('../../src/utils/hashGenerator');

describe('validateAlias', () => {
  test('accepts valid alias', () => {
    expect(validateAlias('my-link').valid).toBe(true);
    expect(validateAlias('abc').valid).toBe(true);
    expect(validateAlias('UPPER_lower-123').valid).toBe(true);
  });

  test('rejects alias that is too short', () => {
    const result = validateAlias('ab');
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/characters/);
  });

  test('rejects alias with special characters', () => {
    const result = validateAlias('my link!');
    expect(result.valid).toBe(false);
  });

  test('rejects alias that is too long', () => {
    const longAlias = 'a'.repeat(31);
    const result = validateAlias(longAlias);
    expect(result.valid).toBe(false);
  });
});
