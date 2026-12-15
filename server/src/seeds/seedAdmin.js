const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const { ROLES } = require('../config/permissions');
const User = require('../models/User');
const WebsiteSettings = require('../models/WebsiteSettings');

const run = async () => {
  const { name, email, phone, password } = env.seedAdmin;

  if (!email || !password) {
    // eslint-disable-next-line no-console
    console.error(
      '[seed:admin] SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in environment variables.'
    );
    process.exit(1);
  }

  await connectDB();

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });

  if (existing) {
    // eslint-disable-next-line no-console
    console.log(`[seed:admin] Super Admin already exists: ${normalizedEmail}`);
  } else {
    const passwordHash = await bcrypt.hash(password, 12);
    await User.create({
      name,
      email: normalizedEmail,
      phone,
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      isActive: true,
    });
    // eslint-disable-next-line no-console
    console.log(`[seed:admin] Created Super Admin: ${normalizedEmail}`);
  }

  await WebsiteSettings.findOneAndUpdate(
    { singletonKey: 'main' },
    { $setOnInsert: { singletonKey: 'main' } },
    { upsert: true, setDefaultsOnInsert: true }
  );
  // eslint-disable-next-line no-console
  console.log('[seed:admin] WebsiteSettings verified.');

  await disconnectDB();
};

run().catch(async (err) => {
  // eslint-disable-next-line no-console
  console.error('[seed:admin] Failed:', err);
  await disconnectDB();
  process.exit(1);
});
