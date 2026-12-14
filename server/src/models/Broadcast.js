import mongoose from 'mongoose';

const broadcastSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
  title: { type: String, required: true, trim: true },
  body: { type: String, required: true, trim: true },
  tag: { type: String, default: '' },
  status: { type: String, enum: ['sending', 'completed', 'partial', 'failed'], default: 'sending' },
  recipients: [{
    contact: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact' },
    waId: String,
    status: { type: String, enum: ['queued', 'sent', 'mocked', 'failed'], default: 'queued' },
    error: { type: String, default: '' },
    sentAt: Date
  }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

export default mongoose.model('Broadcast', broadcastSchema);
