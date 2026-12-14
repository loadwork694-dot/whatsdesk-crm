import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { Server as SocketServer } from 'socket.io';
import { connectDatabase } from './config/db.js';
import Tag from './models/Tag.js';
import User from './models/User.js';
import { authenticate } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import conversationRoutes from './routes/conversations.js';
import messageRoutes from './routes/messages.js';
import tagRoutes from './routes/tags.js';
import quickReplyRoutes from './routes/quickReplies.js';
import assignmentRoutes from './routes/assignments.js';
import broadcastRoutes from './routes/broadcasts.js';
import webhookRoutes from './routes/webhook.js';

const app = express();
const server = http.createServer(app);
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((origin) => origin.trim());
const io = new SocketServer(server, { cors: { origin: allowedOrigins, methods: ['GET', 'POST', 'PATCH', 'DELETE'] } });

app.set('io', io);
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '1mb' }));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/webhook', webhookRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/conversations', authenticate, conversationRoutes);
app.use('/api/messages', authenticate, messageRoutes);
app.use('/api/tags', authenticate, tagRoutes);
app.use('/api/quick-replies', authenticate, quickReplyRoutes);
app.use('/api/assignments', authenticate, assignmentRoutes);
app.use('/api/broadcasts', authenticate, broadcastRoutes);
app.use((error, req, res, next) => {
  console.error(error);
  if (error.code === 11000) return res.status(409).json({ message: 'A record with that value already exists' });
  if (error.name === 'ValidationError') return res.status(400).json({ message: error.message });
  if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid identifier' });
  res.status(500).json({ message: 'Internal server error' });
});

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).select('_id active');
    if (!user?.active) return next(new Error('Account unavailable'));
    socket.data.userId = user.id;
    next();
  } catch (error) {
    next(new Error(error.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token'));
  }
});
io.on('connection', (socket) => {
  socket.join('team-inbox');
  console.info('[Socket.IO] client connected', {
    socketId: socket.id,
    connectedClients: io.engine.clientsCount,
    processId: process.pid
  });
  socket.on('disconnect', (reason) => {
    console.info('[Socket.IO] client disconnected', {
      socketId: socket.id,
      reason,
      connectedClients: io.engine.clientsCount,
      processId: process.pid
    });
  });
});

const port = Number(process.env.PORT || 5000);
try {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');
  await connectDatabase();
  await Promise.all(['Sales', 'Support', 'VIP'].map((name) => Tag.updateOne(
    { key: name.toLocaleLowerCase() },
    { $setOnInsert: { name, key: name.toLocaleLowerCase() } },
    { upsert: true }
  )));
  server.listen(port, () => console.log(`WhatsDesk API listening on port ${port}`));
} catch (error) {
  console.error('Server startup failed:', error);
  process.exitCode = 1;
}
