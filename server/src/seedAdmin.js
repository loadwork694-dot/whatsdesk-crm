import 'dotenv/config';
import mongoose from 'mongoose';
import { ensureDefaultOrganization } from './services/organizations.js';
import User from './models/User.js';
import { connectDatabase } from './config/db.js';

try {
  await connectDatabase();
  const organization = await ensureDefaultOrganization();
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required');
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    if (!existing.organizationId) {
      existing.organizationId = organization._id;
      await existing.save();
    }
    console.log(`Admin already exists: ${email}`);
  } else {
    await User.create({
      organizationId: organization._id,
      name: process.env.SEED_ADMIN_NAME || 'Admin',
      email,
      password,
      role: 'admin'
    });
    console.log(`Admin created: ${email}`);
  }
} finally {
  await mongoose.disconnect();
}
