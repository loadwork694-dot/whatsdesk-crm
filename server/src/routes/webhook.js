import { Router } from 'express';
import Contact from '../models/Contact.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { addTagIfMissing, routeInboundMessage } from '../services/router.js';

const router = Router();

router.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token && token === process.env.WHATSAPP_VERIFY_TOKEN) return res.status(200).send(challenge);
  res.sendStatus(403);
});

router.post('/', async (req, res) => {
  try {
    const entries = req.body.entry || [];
    for (const entry of entries) {
      for (const change of entry.changes || []) {
        const value = change.value || {};
        const profiles = new Map((value.contacts || []).map((item) => [item.wa_id, item.profile?.name || '']));
        for (const status of value.statuses || []) {
          const mappedStatus = { sent: 'sent', delivered: 'delivered', read: 'read', failed: 'failed' }[status.status];
          if (!mappedStatus) continue;
          const message = await Message.findOneAndUpdate(
            { waMessageId: status.id },
            { status: mappedStatus, ...(mappedStatus === 'failed' ? { error: status.errors?.[0]?.title || 'WhatsApp delivery failed' } : {}) },
            { new: true }
          );
          if (message) req.app.get('io').emit('message_status_updated', {
            conversationId: String(message.conversation),
            message
          });
        }
        for (const incoming of value.messages || []) {
          if (!incoming.from || !incoming.id) continue;
          console.info('[WhatsApp webhook] inbound message received', {
            messageId: incoming.id,
            processId: process.pid
          });
          if (await Message.exists({ waMessageId: incoming.id })) continue;
          const waId = incoming.from;
          const profileName = profiles.get(waId) || '';
          const body = incoming.text?.body
            || incoming.button?.text
            || incoming.interactive?.button_reply?.title
            || incoming.interactive?.list_reply?.title
            || incoming[incoming.type]?.caption
            || incoming[incoming.type]?.filename
            || `[${incoming.type || 'unsupported'} message]`;
          const contact = await Contact.findOneAndUpdate(
            { waId },
            { $set: { ...(profileName ? { profileName } : {}), lastSeenAt: new Date() }, $setOnInsert: { name: profileName } },
            { new: true, upsert: true, setDefaultsOnInsert: true }
          );
          let conversation = await Conversation.findOne({ contact: contact._id, status: { $ne: 'closed' } });
          const isNewConversation = !conversation;
          const previousAssignee = conversation?.assignedTo ? String(conversation.assignedTo) : '';
          const routing = await routeInboundMessage(body, { assignFallback: isNewConversation });
          if (isNewConversation) {
            if (routing.tag) addTagIfMissing(contact.tags, routing.tag);
            conversation = await Conversation.create({
              contact: contact._id,
              assignedTo: routing.assignee,
              tags: routing.tag ? [routing.tag] : []
            });
          } else if (routing.matched) {
            conversation.assignedTo = routing.assignee;
            if (routing.tag) {
              addTagIfMissing(conversation.tags, routing.tag);
              addTagIfMissing(contact.tags, routing.tag);
            }
          }
          if (contact.isModified('tags')) await contact.save();
          const message = await Message.create({
            conversation: conversation._id,
            contact: contact._id,
            direction: 'inbound',
            body,
            type: incoming.type,
            waMessageId: incoming.id,
            status: 'received',
            timestamp: incoming.timestamp ? new Date(Number(incoming.timestamp) * 1000) : new Date()
          });
          conversation.lastMessage = message.body;
          conversation.lastMessageAt = message.timestamp;
          conversation.unreadCount += 1;
          if (isNewConversation) conversation.status = 'open';
          await conversation.save();
          const populated = await Conversation.findById(conversation._id)
            .populate('contact', 'waId name profileName tags notes')
            .populate('assignedTo', 'name email role');
          const savedMessage = await message.populate('sentBy', 'name');
          const io = req.app.get('io');
          console.info('[WhatsApp webhook] emitting new_message', {
            conversationId: conversation.id,
            messageId: savedMessage.id,
            connectedClients: io.engine.clientsCount,
            processId: process.pid
          });
          io.emit('new_message', { conversationId: conversation.id, message: savedMessage });
          console.info('[WhatsApp webhook] emitted new_message', {
            conversationId: conversation.id,
            messageId: savedMessage.id,
            connectedClients: io.engine.clientsCount,
            processId: process.pid
          });
          io.emit('conversation_updated', populated);
          const currentAssignee = populated.assignedTo ? String(populated.assignedTo._id) : '';
          if ((isNewConversation || routing.matched) && currentAssignee !== previousAssignee) {
            io.emit('chat_assigned', populated);
          }
        }
      }
    }
    res.sendStatus(200);
  } catch (error) {
    console.error('WhatsApp webhook processing failed:', error);
    if (!res.headersSent) res.status(500).json({ message: 'Webhook processing failed' });
  }
});

export default router;
