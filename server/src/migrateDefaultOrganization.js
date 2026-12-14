import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from './config/db.js';
import AssignmentRule from './models/AssignmentRule.js';
import Broadcast from './models/Broadcast.js';
import Contact from './models/Contact.js';
import Conversation from './models/Conversation.js';
import Message from './models/Message.js';
import QuickReply from './models/QuickReply.js';
import Tag from './models/Tag.js';
import User from './models/User.js';
import { ensureDefaultOrganization } from './services/organizations.js';

const tenantModels = [
  ['users', User],
  ['contacts', Contact],
  ['conversations', Conversation],
  ['messages', Message],
  ['assignment rules', AssignmentRule],
  ['tags', Tag],
  ['quick replies', QuickReply],
  ['broadcasts', Broadcast]
];

try {
  await connectDatabase();
  const organization = await ensureDefaultOrganization();
  console.log(`Using default organization "${organization.name}" (${organization.id}).`);

  for (const [label, model] of tenantModels) {
    const result = await model.updateMany(
      { organizationId: null },
      { $set: { organizationId: organization._id } }
    );
    console.log(`Assigned ${result.modifiedCount} ${label} to the default organization.`);
  }
} catch (error) {
  console.error('Default organization migration failed:', error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
