import { Router } from 'express';
import Broadcast from '../models/Broadcast.js';
import Contact from '../models/Contact.js';
import { sendWhatsAppText } from '../services/whatsapp.js';

const router = Router();
router.get('/', async (req, res) => {
  const broadcasts = await Broadcast.find().populate('createdBy', 'name').sort({ createdAt: -1 }).limit(100);
  res.json({ broadcasts });
});

router.post('/', async (req, res) => {
  const { title, body, tag = '' } = req.body;
  if (!title?.trim() || !body?.trim()) return res.status(400).json({ message: 'Title and message are required' });
  const query = tag.trim() ? { tags: tag.trim() } : {};
  const contacts = await Contact.find(query).select('_id waId');
  if (!contacts.length) return res.status(400).json({ message: 'No contacts match the selected audience' });

  const broadcast = await Broadcast.create({
    title: title.trim(),
    body: body.trim(),
    tag: tag.trim(),
    createdBy: req.user._id,
    recipients: contacts.map((contact) => ({ contact: contact._id, waId: contact.waId }))
  });
  let successCount = 0;
  for (const recipient of broadcast.recipients) {
    try {
      const result = await sendWhatsAppText(recipient.waId, broadcast.body);
      recipient.status = result.status;
      recipient.sentAt = new Date();
      successCount += 1;
    } catch (error) {
      recipient.status = 'failed';
      recipient.error = error.message;
    }
  }
  broadcast.status = successCount === contacts.length ? 'completed' : successCount ? 'partial' : 'failed';
  await broadcast.save();
  res.status(successCount ? 201 : 502).json({ broadcast });
});

export default router;
