/**
 * One-time seed: creates default admin if none exists.
 * Usage: node scripts/seedAdmin.mjs
 * Requires .env with MONGODB_URI and JWT_SECRET (env.js loads dotenv from cwd).
 */
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '..', '.env') });

const { User } = await import('../src/models/User.js');

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is required');
  process.exit(1);
}

const email = process.env.SEED_ADMIN_EMAIL || 'admin@example.com';
const password = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';
const name = process.env.SEED_ADMIN_NAME || 'Administrator';

await mongoose.connect(uri);

const existing = await User.findOne({ email });
if (existing) {
  console.log('Admin already exists:', email);
  await mongoose.disconnect();
  process.exit(0);
}

const passwordHash = await User.hashPassword(password);
await User.create({
  name,
  email,
  passwordHash,
  role: 'admin',
  isActive: true,
});

console.log('Seeded admin user:', email);
console.log('Default password (change immediately):', password);

await mongoose.disconnect();
process.exit(0);
