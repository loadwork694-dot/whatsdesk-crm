import mongoose from 'mongoose';

const assignmentRuleSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
  keyword: { type: String, required: true, trim: true, lowercase: true },
  tag: { type: String, default: '' },
  assignee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    set: (value) => value === '' ? null : value
  },
  enabled: { type: Boolean, default: true }
}, { timestamps: true });

assignmentRuleSchema.index({ keyword: 1 }, { unique: true });
export default mongoose.model('AssignmentRule', assignmentRuleSchema);
