import mongoose from 'mongoose';

const tagSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
  name: { type: String, required: true, trim: true },
  key: { type: String, required: true, unique: true, select: false }
}, { timestamps: true });

tagSchema.pre('validate', function setKey() {
  if (this.name) this.key = this.name.toLocaleLowerCase();
});

export default mongoose.model('Tag', tagSchema);
