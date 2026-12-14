import mongoose from 'mongoose';

const contactSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
  waId: { type: String, required: true, unique: true, index: true },
  name: { type: String, default: '' },
  profileName: { type: String, default: '' },
  tags: [{ type: String, trim: true }],
  notes: [{
    body: { type: String, required: true, trim: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now }
  }],
  lastSeenAt: Date
}, { timestamps: true });

export default mongoose.model('Contact', contactSchema);
