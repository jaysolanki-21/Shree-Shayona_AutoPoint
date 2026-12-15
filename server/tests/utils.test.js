const { normalizeIndianMobile, formatINR, formatKm } = require('../src/utils/indianFormat');
const { parseAndMaskRegistration } = require('../src/utils/maskRegistration');
const { sanitizeDeep } = require('../src/utils/sanitizeInput');
const { toSlug } = require('../src/utils/slugify');
const { hasPermission, ROLES } = require('../src/config/permissions');

describe('Domain utilities & RBAC matrix', () => {
  test('normalizes Indian mobile numbers and rejects invalid ones', () => {
    expect(normalizeIndianMobile('9876543210')).toBe('+919876543210');
    expect(normalizeIndianMobile('+91 98765-43210')).toBe('+919876543210');
    expect(normalizeIndianMobile('09876543210')).toBe('+919876543210');
    expect(normalizeIndianMobile('1234567890')).toBeNull();
    expect(normalizeIndianMobile('98765')).toBeNull();
  });

  test('formats INR and kilometres in Indian grouping', () => {
    expect(formatINR(125000)).toBe('₹ 1,25,000');
    expect(formatKm(32400)).toBe('32,400 km');
  });

  test('masks vehicle registration numbers safely', () => {
    const masked = parseAndMaskRegistration('GJ-05-AB-1234');
    expect(masked.registrationState).toBe('GJ');
    expect(masked.rtoCode).toBe('GJ05');
    expect(masked.registrationNumberMasked).toBe('GJ05 ••••');
    expect(masked.cleanedFull).toBe('GJ05AB1234');
  });

  test('sanitizes XSS payloads while preserving password fields', () => {
    const dirty = {
      name: '<script>alert(1)</script>Rohan',
      password: 'My<Pass>123',
      nested: { note: '<img src=x onerror=alert(1)>Clean text' },
    };
    const clean = sanitizeDeep(dirty);
    expect(clean.name).toBe('Rohan');
    expect(clean.password).toBe('My<Pass>123');
    expect(clean.nested.note).toBe('Clean text');
  });

  test('generates clean URL slugs', () => {
    expect(toSlug('Honda CB Shine 2022')).toBe('honda-cb-shine-2022');
  });

  test('enforces RBAC permission matrix', () => {
    expect(hasPermission(ROLES.SUPER_ADMIN, 'user:write')).toBe(true);
    expect(hasPermission(ROLES.SUPER_ADMIN, 'audit:read')).toBe(true);
    expect(hasPermission(ROLES.ADMIN, 'vehicle:write')).toBe(true);
    expect(hasPermission(ROLES.ADMIN, 'user:write')).toBe(false);
    expect(hasPermission(ROLES.STAFF, 'vehicle:write')).toBe(false);
    expect(hasPermission(ROLES.STAFF, 'enquiry:read:assigned')).toBe(true);
    expect(hasPermission(ROLES.STAFF, 'enquiry:read')).toBe(false);
  });
});
