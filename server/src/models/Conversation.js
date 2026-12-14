import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
  contact: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true, index: true },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  status: { type: String, enum: ['open', 'pending', 'closed'], default: 'open', index: true },
  tags: [{ type: String, trim: true }],
  lastMessage: { type: String, default: '' },
  lastMessageAt: { type: Date, default: Date.now, index: true },
  unreadCount: { type: Number, default: 0 }
}, { timestamps: true });

conversationSchema.index({ status: 1, lastMessageAt: -1 });
export default mongoose.model('Conversation', conversationSchema);
