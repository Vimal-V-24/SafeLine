require('dotenv').config();

const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');

const { assessRisk } = require('./src/crisisDetection');
const { saveCheckin, getAllDecrypted } = require('./src/storage');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10kb' })); // small limit: this is short text, not file uploads
app.use(express.static('public'));

// --- Rate limiting: slows down abuse / scripted spam against the API ---
const checkinLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { error: 'Too many submissions. Please wait a moment and try again.' },
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Too many login attempts. Try again later.' },
});

// --- Very small in-memory session store for the counselor dashboard ---
// (A real deployment would use signed cookies / JWTs; this keeps the demo
// self-contained while still requiring a valid token per request.)
const activeSessions = new Map(); // token -> expiry timestamp
const SESSION_TTL_MS = 30 * 60 * 1000;

function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const expiry = token && activeSessions.get(token);
  if (!token || !expiry || expiry < Date.now()) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }
  next();
}

// --- Basic input validation helper ---
function isValidCheckin(body) {
  return (
    body &&
    typeof body.message === 'string' &&
    body.message.trim().length > 0 &&
    body.message.length <= 2000 &&
    (body.studentAlias === undefined || typeof body.studentAlias === 'string')
  );
}

// POST /api/checkin — student submits a check-in
app.post('/api/checkin', checkinLimiter, (req, res) => {
  if (!isValidCheckin(req.body)) {
    return res.status(400).json({ error: 'Invalid check-in payload.' });
  }

  const message = req.body.message.trim();
  const studentAlias = (req.body.studentAlias || '').trim().slice(0, 60);

  const { level, matched } = assessRisk(message);
  saveCheckin({ studentAlias, message, riskLevel: level });

  if (level === 'high') {
    return res.json({
      escalate: true,
      level,
      response: {
        headline: "You're not alone, and this matters. Let's get you real help right now.",
        actions: [
          { label: 'Call campus crisis line', type: 'call', value: 'tel:+1-000-000-0000' },
          { label: 'Message an on-call counselor now', type: 'chat', value: '/counselor-chat' },
          { label: 'National crisis line (24/7)', type: 'call', value: 'tel:988' },
        ],
      },
    });
  }

  if (level === 'moderate') {
    return res.json({
      escalate: true,
      level,
      response: {
        headline: 'It sounds like things are heavy right now. Would you like to talk to someone today?',
        actions: [
          { label: 'Book a same-day counselor slot', type: 'link', value: '/booking' },
          { label: 'Message an on-call counselor', type: 'chat', value: '/counselor-chat' },
        ],
      },
    });
  }

  return res.json({
    escalate: false,
    level,
    response: {
      headline: 'Thanks for checking in.',
      actions: [{ label: 'View wellness resources', type: 'link', value: '/resources' }],
    },
  });
});

// POST /api/counselor/login
app.post('/api/counselor/login', loginLimiter, (req, res) => {
  const { password } = req.body || {};
  const hash = process.env.COUNSELOR_PASSWORD_HASH;

  if (!hash) {
    return res.status(500).json({ error: 'Server not configured. Set COUNSELOR_PASSWORD_HASH.' });
  }
  if (!password || !bcrypt.compareSync(password, hash)) {
    return res.status(401).json({ error: 'Incorrect password.' });
  }

  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, Date.now() + SESSION_TTL_MS);
  res.json({ token, expiresInMs: SESSION_TTL_MS });
});

// GET /api/counselor/checkins — authenticated only, decrypts on the fly
app.get('/api/counselor/checkins', requireAuth, (req, res) => {
  const records = getAllDecrypted().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  res.json({ records });
});

app.listen(PORT, () => {
  console.log(`SafeLine server running on http://localhost:${PORT}`);
});
