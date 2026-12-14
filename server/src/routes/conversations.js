import { Router } from 'express';
import mongoose from 'mongoose';
import Contact from '../models/Contact.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import User from '../models/User.js';

const router = Router();

router.get('/', async (req, res) => {
  const filter = {};
  if (['open', 'pending', 'closed'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.mine === 'true') filter.assignedTo = req.user._id;
  if (req.query.assignedTo && mongoose.isValidObjectId(req.query.assignedTo)) filter.assignedTo = req.query.assignedTo;
  if (req.query.tag) filter.tags = req.query.tag;
  const conversations = await Conversation.find(filter)
    .populate('contact', 'waId name profileName tags notes')
    .populate('assignedTo', 'name email role')
    .sort({ lastMessageAt: -1 })
    .limit(150);
  res.json({ conversations });
});

router.get('/:id', async (req, res) => {
  const conversation = await Conversation.findById(req.params.id)
    .populate({ path: 'contact', select: 'waId name profileName tags notes', populate: { path: 'notes.author', select: 'name' } })
    .populate('assignedTo', 'name email role');
  if (!conversation) return res.status(404).json({ message: 'Conversation not found' });
  const messages = await Message.find({ conversation: conversation._id })
    .populate('sentBy', 'name')
    .sort({ timestamp: 1 })
    .limit(500);
  if (conversation.unreadCount) {
    conversation.unreadCount = 0;
    await conversation.save();
    req.app.get('io').emit('conversation_updated', conversation);
  }
  res.json({ conversation, messages });
});

router.patch('/:id', async (req, res) => {
  const conversation = await Conversation.findById(req.params.id);
  if (!conversation) return res.status(404).json({ message: 'Conversation not found' });
  const { status, assignedTo, tags } = req.body;
  if (status !== undefined) {
    if (!['open', 'pending', 'closed'].includes(status)) return res.status(400).json({ message: 'Invalid status' });
    conversation.status = status;
  }
  if (assignedTo !== undefined) {
    if (assignedTo && !mongoose.isValidObjectId(assignedTo)) return res.status(400).json({ message: 'Invalid assignee' });
    if (assignedTo) {
      const agent = await User.findOne({ _id: assignedTo, active: true });
      if (!agent) return res.status(400).json({ message: 'Assignee not found or inactive' });
    }
    conversation.assignedTo = assignedTo || null;
  }
  if (Array.isArray(tags)) conversation.tags = [...new Set(tags.map((tag) => String(tag).trim()).filter(Boolean))];
  await conversation.save();
  const populated = await conversation.populate([
    { path: 'contact', select: 'waId name profileName tags notes' },
    { path: 'assignedTo', select: 'name email role' }
  ]);
  const io = req.app.get('io');
  io.emit('conversation_updated', populated);
  if (assignedTo !== undefined) io.emit('chat_assigned', populated);
  if (status === 'closed') io.emit('chat_closed', populated);
  res.json({ conversation: populated });
});

router.post('/:id/notes', async (req, res) => {
  const { body } = req.body;
  if (!body?.trim()) return res.status(400).json({ message: 'Note cannot be empty' });
  const conversation = await Conversation.findById(req.params.id).populate('contact');
  if (!conversation) return res.status(404).json({ message: 'Conversation not found' });
  conversation.contact.notes.push({ body: body.trim(), author: req.user._id });
  await conversation.contact.save();
  await conversation.contact.populate('notes.author', 'name');
  const note = conversation.contact.notes[conversation.contact.notes.length - 1];
  await conversation.populate([
    { path: 'contact', select: 'waId name profileName tags notes', populate: { path: 'notes.author', select: 'name' } },
    { path: 'assignedTo', select: 'name email role' }
  ]);
  req.app.get('io').emit('conversation_updated', conversation);
  res.status(201).json({ note });
});

router.delete('/:id/notes/:noteId', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id) || !mongoose.isObjectIdOrHexString(req.params.noteId)) {
    return res.status(400).json({ message: 'Invalid conversation or note identifier' });
  }
  const conversation = await Conversation.findById(req.params.id).populate('contact');
  if (!conversation) return res.status(404).json({ message: 'Conversation not found' });
  if (!conversation.contact) return res.status(404).json({ message: 'Contact not found' });

  const note = conversation.contact.notes.id(req.params.noteId);
  if (!note) return res.status(404).json({ message: 'Note not found for this conversation' });
  note.deleteOne();
  await conversation.contact.save();

  await conversation.populate([
    { path: 'contact', select: 'waId name profileName tags notes', populate: { path: 'notes.author', select: 'name' } },
    { path: 'assignedTo', select: 'name email role' }
  ]);
  req.app.get('io').emit('conversation_updated', conversation);
  res.json({ conversationId: conversation.id, noteId: req.params.noteId });
});

router.patch('/:id/contact', async (req, res) => {
  const conversation = await Conversation.findById(req.params.id).populate('contact');
  if (!conversation) return res.status(404).json({ message: 'Conversation not found' });
  const { name, tags } = req.body;
  if (typeof name === 'string') conversation.contact.name = name.trim();
  if (Array.isArray(tags)) conversation.contact.tags = [...new Set(tags.map((tag) => String(tag).trim()).filter(Boolean))];
  await conversation.contact.save();
  if (Array.isArray(tags)) conversation.tags = conversation.contact.tags;
  await conversation.save();
  await conversation.populate([
    { path: 'contact', select: 'waId name profileName tags notes', populate: { path: 'notes.author', select: 'name' } },
    { path: 'assignedTo', select: 'name email role' }
  ]);
  req.app.get('io').emit('conversation_updated', conversation);
  res.json({ contact: conversation.contact, conversation });
});

export default router;
