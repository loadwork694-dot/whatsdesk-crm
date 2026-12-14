import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
  if (!user || !user.active || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: 'Email or password is incorrect' });
  }
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

router.get('/agents', authenticate, async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { active: true };
  const agents = await User.find(filter).select('_id name email role active createdAt').sort({ createdAt: 1 });
  res.json({ agents });
});

router.post('/agents', authenticate, requireAdmin, async (req, res) => {
  const { name, email, password, role = 'agent' } = req.body;
  if (!name || !email || !password || !['admin', 'agent'].includes(role)) {
    return res.status(400).json({ message: 'Name, email, password, and a valid role are required' });
  }
  if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
  const user = await User.create({ name, email, password, role });
  res.status(201).json({ agent: { id: user.id, name: user.name, email: user.email, role: user.role, active: user.active } });
});

router.patch('/agents/:id', authenticate, requireAdmin, async (req, res) => {
  const update = {};
  if (typeof req.body.active === 'boolean') update.active = req.body.active;
  if (['admin', 'agent'].includes(req.body.role)) update.role = req.body.role;
  if (typeof req.body.name === 'string' && req.body.name.trim()) update.name = req.body.name.trim();
  const target = await User.findById(req.params.id).select('_id role active');
  if (!target) return res.status(404).json({ message: 'Agent not found' });
  if (target.id === req.user.id && (update.active === false || update.role === 'agent')) {
    return res.status(400).json({ message: 'You cannot deactivate or demote your own account' });
  }
  const removingAdmin = target.role === 'admin' && target.active &&
    (update.active === false || update.role === 'agent');
  if (removingAdmin && await User.countDocuments({ role: 'admin', active: true }) <= 1) {
    return res.status(409).json({ message: 'At least one active admin account must remain' });
  }
  const agent = await User.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true })
    .select('_id name email role active');
  res.json({ agent });
});

export default router;
