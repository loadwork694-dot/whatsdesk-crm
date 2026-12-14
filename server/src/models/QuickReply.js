import mongoose from 'mongoose';

const quickReplySchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
  shortcut: { type: String, required: true, trim: true },
  title: { type: String, required: true, trim: true },
  body: { type: String, required: true, trim: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

quickReplySchema.index({ shortcut: 1 }, { unique: true });
export default mongoose.model('QuickReply', quickReplySchema);
