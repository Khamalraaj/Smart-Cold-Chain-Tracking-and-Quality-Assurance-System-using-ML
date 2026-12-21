const express = require('express');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'cryosync-demo-secret';
const DATA_DIR = path.join(__dirname, '..', 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

const seedUsers = [
  { id: 'seed-manager', name: 'Warehouse Manager', username: 'manager', email: 'manager@test.com', password: 'password123', role: 'manager' },
  { id: 'seed-mediator', name: 'Transport Mediator', username: 'mediator', email: 'mediator@test.com', password: 'password123', role: 'mediator' },
  { id: 'seed-consumer', name: 'Quality Consumer', username: 'consumer', email: 'consumer@test.com', password: 'password123', role: 'consumer' },
  { id: 'seed-demo', name: 'CryoSync Demo', username: 'cryosync_demo', email: 'demo@cryosync.local', password: 'CryoSync@2026', role: 'manager' }
];

const ensureDataDir = () => {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
};

const readLocalUsers = () => {
  ensureDataDir();
  if (!fs.existsSync(USERS_FILE)) return [];
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
};

const writeLocalUsers = (users) => {
  ensureDataDir();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
};

const ensureSeedUsers = async () => {
  try {
    for (const seed of seedUsers) {
      const existing = await User.findOne({ $or: [{ email: seed.email }, { username: seed.username }] });
      if (!existing) {
        await User.create({
          name: seed.name,
          username: seed.username,
          email: seed.email,
          password: seed.password,
          role: seed.role,
          phone: seed.role === 'manager' ? '+1234567890' : '+0987654321'
        });
      }
    }
    return true;
  } catch (error) {
    const users = readLocalUsers();
    for (const seed of seedUsers) {
      const found = users.find((u) => u.email === seed.email || u.username === seed.username);
      if (!found) {
        users.push({ ...seed, password: bcrypt.hashSync(seed.password, 10) });
      }
    }
    writeLocalUsers(users);
    return false;
  }
};

const generateToken = (id, role) => jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '7d' });

const localUserByIdentifier = (identifier) => {
  const normalized = String(identifier || '').trim().toLowerCase();
  if (!normalized) return null;
  const users = readLocalUsers();
  return users.find((u) => (u.username && u.username.toLowerCase() === normalized) || (u.email && u.email.toLowerCase() === normalized) || u.id === normalized);
};

const resolveLoginUser = async (identifier) => {
  if (!identifier) return null;
  const normalized = String(identifier).trim();
  if (!normalized) return null;

  const query = normalized.includes('@')
    ? { $or: [{ email: normalized.toLowerCase() }, { username: normalized.toLowerCase() }] }
    : { $or: [{ username: normalized.toLowerCase() }, { email: normalized.toLowerCase() }] };

  try {
    const user = await User.findOne(query);
    if (user) return user;
  } catch (error) {
    // fall through to local seed file
  }

  const local = localUserByIdentifier(normalized);
  if (!local) return null;
  return {
    _id: local.id,
    id: local.id,
    name: local.name,
    username: local.username,
    email: local.email,
    role: local.role,
    matchPassword: async (password) => bcrypt.compare(password, local.password)
  };
};

router.post('/register', async (req, res) => {
  try {
    const { name, username, email, password, role, phone } = req.body;

    const lookup = email || username;
    const userExists = lookup ? await User.findOne({ $or: [{ email: String(lookup).toLowerCase() }, { username: String(username || '').toLowerCase() }] }) : null;
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const user = await User.create({
      name: name || username || 'CryoSync User',
      username: username ? username.toLowerCase() : undefined,
      email: (email || `${(username || 'user').toLowerCase()}@cryosync.local`).toLowerCase(),
      password,
      role: role || 'manager',
      phone: phone || ''
    });

    res.status(201).json({
      _id: user._id,
      name: user.name,
      username: user.username,
      email: user.email,
      role: user.role,
      token: generateToken(user._id, user.role)
    });
  } catch (error) {
    const users = readLocalUsers();
    const usernameKey = String(req.body.username || '').trim().toLowerCase();
    const emailKey = String(req.body.email || '').trim().toLowerCase();
    const exists = users.some((u) => (u.username && u.username.toLowerCase() === usernameKey) || (u.email && u.email.toLowerCase() === emailKey));
    if (exists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const created = {
      id: `local-user-${Date.now()}`,
      name: req.body.name || usernameKey || 'CryoSync User',
      username: usernameKey || undefined,
      email: emailKey || `${usernameKey || 'user'}@cryosync.local`,
      password: bcrypt.hashSync(String(req.body.password || 'password123'), 10),
      role: req.body.role || 'manager'
    };
    users.push(created);
    writeLocalUsers(users);
    res.status(201).json({
      _id: created.id,
      name: created.name,
      username: created.username,
      email: created.email,
      role: created.role,
      token: generateToken(created.id, created.role)
    });
  }
});

router.post('/login', async (req, res) => {
  try {
    await ensureSeedUsers();
    const { username, email, password } = req.body;
    const identifier = username || email;
    const user = await resolveLoginUser(identifier);
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid username/email or password' });
    }

    res.json({
      _id: user._id || user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      role: user.role,
      token: generateToken(user._id || user.id, user.role)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = { ensureSeedUsers };
module.exports = router;
