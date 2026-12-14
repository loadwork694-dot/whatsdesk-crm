import { Router } from 'express';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { sendWhatsAppText } from '../services/whatsapp.js';

const router = Router();

router.post('/:conversationId', async (req, res) => {
  const body = String(req.body.body || '').trim();
  if (!body) return res.status(400).json({ message: 'Message cannot be empty' });
  const conversation = await Conversation.findById(req.params.conversationId).populate('contact');
  if (!conversation) return res.status(404).json({ message: 'Conversation not found' });
  if (conversation.status === 'closed') return res.status(409).json({ message: 'Reopen this conversation before replying' });

  const message = await Message.create({
    conversation: conversation._id,
    contact: conversation.contact._id,
    direction: 'outbound',
    body,
    sentBy: req.user._id,
    status: 'queued'
  });
  try {
    const result = await sendWhatsAppText(conversation.contact.waId, body);
    message.status = result.status;
    message.waMessageId = result.messageId || undefined;
    await message.save();
    conversation.lastMessage = body;
    conversation.lastMessageAt = message.timestamp;
    await conversation.save();
    const payload = await message.populate('sentBy', 'name');
    const io = req.app.get('io');
    io.emit('new_message', { conversationId: conversation.id, message: payload });
    io.emit('conversation_updated', await conversation.populate('assignedTo', 'name email role'));
    res.status(201).json({ message: payload });
  } catch (error) {
    message.status = 'failed';
    message.error = error.message;
    await message.save();
    conversation.lastMessage = body;
    conversation.lastMessageAt = message.timestamp;
    await conversation.save();
    const io = req.app.get('io');
    io.emit('new_message', { conversationId: conversation.id, message: await message.populate('sentBy', 'name') });
    io.emit('conversation_updated', await conversation.populate('assignedTo', 'name email role'));
    res.status(502).json({ message: error.message, failedMessageId: message.id });
  }
});

export default router;
