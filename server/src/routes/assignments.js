import { Router } from 'express';
import mongoose from 'mongoose';
import AssignmentRule from '../models/AssignmentRule.js';
import User from '../models/User.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAdmin);

function normalizeAssignee(value) {
  return value == null || (typeof value === 'string' && value.trim() === '') ? null : value;
}

async function validateAssignee(assignee) {
  if (assignee === null) return true;
  if (!mongoose.isObjectIdOrHexString(assignee)) return false;
  return Boolean(await User.exists({ _id: assignee, active: true }));
}

router.get('/', async (req, res) => {
  const [rules, agents] = await Promise.all([
    AssignmentRule.find().populate('assignee', 'name email active').sort({ createdAt: 1 }),
    User.find({ active: true }).select('_id name email role')
  ]);
  res.json({ rules, agents });
});
router.post('/', async (req, res) => {
  const { keyword, tag = '' } = req.body;
  const assignee = normalizeAssignee(req.body.assignee);
  if (typeof keyword !== 'string' || !keyword.trim()) return res.status(400).json({ message: 'Keyword is required' });
  if (!await validateAssignee(assignee)) {
    return res.status(400).json({ message: 'Assignee not found or inactive' });
  }
  const rule = await AssignmentRule.create({
    keyword: keyword.trim().toLowerCase(),
    tag: typeof tag === 'string' ? tag.trim() : '',
    assignee
  });
  res.status(201).json({ rule });
});
router.patch('/:id', async (req, res) => {
  const update = {};
  if (typeof req.body.enabled === 'boolean') update.enabled = req.body.enabled;
  if (typeof req.body.tag === 'string') update.tag = req.body.tag.trim();
  if (Object.prototype.hasOwnProperty.call(req.body, 'assignee')) {
    update.assignee = normalizeAssignee(req.body.assignee);
    if (!await validateAssignee(update.assignee)) {
      return res.status(400).json({ message: 'Assignee not found or inactive' });
    }
  }
  const rule = await AssignmentRule.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
  if (!rule) return res.status(404).json({ message: 'Rule not found' });
  res.json({ rule });
});
router.delete('/:id', async (req, res) => {
  const result = await AssignmentRule.findByIdAndDelete(req.params.id);
  if (!result) return res.status(404).json({ message: 'Rule not found' });
  res.status(204).end();
});

export default router;
