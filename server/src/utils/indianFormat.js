const INDIAN_MOBILE_REGEX = /^(?:\+91|91|0)?([6-9]\d{9})$/;

const normalizeIndianMobile = (input) => {
  if (!input) return null;
  const stripped = String(input).replace(/[\s()-]/g, '');
  const match = stripped.match(INDIAN_MOBILE_REGEX);
  if (!match) return null;
  return `+91${match[1]}`;
};

const formatINR = (amount) => {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return '₹ 0';
  return `₹ ${amount.toLocaleString('en-IN')}`;
};

const formatKm = (km) => {
  if (typeof km !== 'number' || Number.isNaN(km)) return '0 km';
  return `${km.toLocaleString('en-IN')} km`;
};

module.exports = {
  INDIAN_MOBILE_REGEX,
  normalizeIndianMobile,
  formatINR,
  formatKm,
};
