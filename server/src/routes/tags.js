import { Router } from 'express';
import mongoose from 'mongoose';
import AssignmentRule from '../models/AssignmentRule.js';
import Contact from '../models/Contact.js';
import Conversation from '../models/Conversation.js';
import Tag from '../models/Tag.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

router.get('/', async (req, res) => {
  const [savedTags, contacts, conversations] = await Promise.all([
    Tag.find().sort({ name: 1 }).select('name'),
    Contact.distinct('tags'),
    Conversation.distinct('tags')
  ]);
  res.json({
    tags: [...new Set([...savedTags.map((tag) => tag.name), ...contacts, ...conversations])].filter(Boolean).sort(),
    managedTags: savedTags
  });
});

router.post('/', requireAdmin, async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  if (!name || name.length > 40) return res.status(400).json({ message: 'Tag name must be between 1 and 40 characters' });
  const key = name.toLocaleLowerCase();
  if (await Tag.exists({ key })) return res.status(409).json({ message: 'That tag already exists' });
  const tag = await Tag.create({ name, key });
  res.status(201).json({ tag });
});

router.delete('/:id', requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid tag identifier' });
  const tag = await Tag.findById(req.params.id);
  if (!tag) return res.status(404).json({ message: 'Tag not found' });
  if (['sales', 'support', 'vip'].includes(tag.name.toLocaleLowerCase())) {
    return res.status(409).json({ message: 'Built-in tags cannot be removed' });
  }
  await tag.deleteOne();
  await Promise.all([
    Contact.updateMany({ tags: tag.name }, { $pull: { tags: tag.name } }),
    Conversation.updateMany({ tags: tag.name }, { $pull: { tags: tag.name } }),
    AssignmentRule.updateMany({ tag: tag.name }, { $set: { tag: '' } })
  ]);
  res.status(204).end();
});

export default router;
