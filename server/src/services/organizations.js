import Organization from '../models/Organization.js';

export async function ensureDefaultOrganization() {
  const name = process.env.DEFAULT_ORGANIZATION_NAME || 'WhatsDesk Workspace';
  return Organization.findOneAndUpdate(
    { slug: 'default' },
    { $setOnInsert: { name, slug: 'default', status: 'active' } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
}
