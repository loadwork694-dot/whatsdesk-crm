import mongoose from 'mongoose';

const whatsappChannelSchema = new mongoose.Schema({
  phoneNumberId: { type: String, trim: true, default: '' },
  displayPhoneNumber: { type: String, trim: true, default: '' },
  businessAccountId: { type: String, trim: true, default: '' },
  apiVersion: { type: String, trim: true, default: 'v21.0' },
  accessTokenSecretRef: { type: String, trim: true, default: '' },
  verifyTokenSecretRef: { type: String, trim: true, default: '' },
  enabled: { type: Boolean, default: false }
}, { _id: false });

const organizationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  status: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
  whatsapp: { type: whatsappChannelSchema, default: () => ({}) }
}, { timestamps: true });

export default mongoose.model('Organization', organizationSchema);
