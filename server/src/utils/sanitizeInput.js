const xss = require('xss');

const SKIP_KEYS = new Set(['password', 'currentPassword', 'newPassword', 'confirmPassword', 'passwordHash']);

const xssOptions = {
  whiteList: {},
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style'],
};

const sanitizeString = (value) => {
  if (typeof value !== 'string') return value;
  return xss(value, xssOptions).trim();
};

const sanitizeDeep = (input, keyName = '') => {
  if (SKIP_KEYS.has(keyName)) {
    return input;
  }
  if (typeof input === 'string') {
    return sanitizeString(input);
  }
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeDeep(item));
  }
  if (input && typeof input === 'object' && !(input instanceof Date) && !Buffer.isBuffer(input)) {
    const result = {};
    for (const [k, v] of Object.entries(input)) {
      result[k] = sanitizeDeep(v, k);
    }
    return result;
  }
  return input;
};

module.exports = {
  sanitizeString,
  sanitizeDeep,
};
