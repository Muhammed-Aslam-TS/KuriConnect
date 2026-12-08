import bcrypt from 'bcryptjs';
import { ROLES, USER_STATUS } from '../config/constants.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { getEnv } from '../config/env.js';
import { User } from '../models/User.js';

async function seedSuperAdmin() {
  const env = getEnv();
  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@kuriconnect.local').toLowerCase();
  const phone = process.env.SEED_ADMIN_PHONE || '+919000000001';
  const password = process.env.SEED_ADMIN_PASSWORD || 'ChangeMeStrong!2026';

  await connectDatabase(env.MONGODB_URI);

  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`[Seed] Super Admin already exists: ${email}`);
    await disconnectDatabase();
    return;
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  await User.create({
    email,
    phone,
    passwordHash,
    role: ROLES.SUPER_ADMIN,
    fullName: 'KuriConnect Super Admin',
    status: USER_STATUS.ACTIVE,
  });

  console.log(`[Seed] Created Super Admin: ${email}`);
  await disconnectDatabase();
}

seedSuperAdmin().catch(async (err) => {
  console.error('[Seed] Failed:', err);
  await disconnectDatabase();
  process.exit(1);
});
