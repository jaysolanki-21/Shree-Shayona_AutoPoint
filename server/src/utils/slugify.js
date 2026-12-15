const toSlug = (text) => {
  if (!text || typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

const generateUniqueSlug = async (Model, baseText, excludeId = null) => {
  const base = toSlug(baseText) || `item-${Date.now()}`;
  let candidate = base;
  let counter = 1;

  // Check across all records including soft-deleted ones since unique index applies to collection
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const query = { slug: candidate };
    if (excludeId) {
      query._id = { $ne: excludeId };
    }
    const existing = await Model.exists(query);
    if (!existing) {
      return candidate;
    }
    counter += 1;
    candidate = `${base}-${counter}`;
  }
};

module.exports = {
  toSlug,
  generateUniqueSlug,
};
