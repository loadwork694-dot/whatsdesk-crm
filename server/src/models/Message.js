import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
  conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
  contact: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true },
  direction: { type: String, enum: ['inbound', 'outbound'], required: true },
  body: { type: String, default: '' },
  type: { type: String, default: 'text' },
  waMessageId: { type: String, sparse: true, unique: true },
  status: { type: String, enum: ['received', 'queued', 'sent', 'delivered', 'read', 'failed', 'mocked'], default: 'received' },
  sentBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  error: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now, index: true }
}, { timestamps: true });

export default mongoose.model('Message', messageSchema);
