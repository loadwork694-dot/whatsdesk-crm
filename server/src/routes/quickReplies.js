import { Router } from 'express';
import QuickReply from '../models/QuickReply.js';

const router = Router();

router.get('/', async (req, res) => res.json({ quickReplies: await QuickReply.find().populate('createdBy', 'name').sort({ title: 1 }) }));
router.post('/', async (req, res) => {
  const { title, shortcut, body } = req.body;
  if ([title, shortcut, body].some((value) => typeof value !== 'string' || !value.trim())) {
    return res.status(400).json({ message: 'Title, shortcut, and reply text are required' });
  }
  const quickReply = await QuickReply.create({
    title: title.trim(),
    shortcut: shortcut.trim().replace(/^\/+/, '').toLowerCase(),
    body: body.trim(),
    createdBy: req.user._id
  });
  res.status(201).json({ quickReply });
});
router.delete('/:id', async (req, res) => {
  const result = await QuickReply.findByIdAndDelete(req.params.id);
  if (!result) return res.status(404).json({ message: 'Quick reply not found' });
  res.status(204).end();
});

export default router;
