import { Router } from 'express';
import { db, hashPassword, verifyPassword, isFreeMode } from '../db.js';
import {
  createSession,
  setSessionCookie,
  clearSessionCookie,
  deleteSession,
  createRateLimiter,
  publicUser,
} from '../auth.js';

export const authRouter = Router();

const authLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 20,
  message: 'محاولات كثيرة متتالية، انتظر دقيقة وجرّب تاني',
});

function normalizeUsername(raw) {
  return String(raw || '').trim().toLowerCase();
}

function isValidUsername(u) {
  return /^[a-zA-Z0-9._@-]{3,80}$/.test(u);
}

authRouter.post('/register', authLimiter, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const username = normalizeUsername(req.body?.username);
  const password = String(req.body?.password || '');

  if (name.length < 2 || name.length > 60) {
    return res.status(400).json({ error: 'اكتب اسمك (من حرفين إلى 60 حرف)' });
  }
  if (!isValidUsername(username)) {
    return res.status(400).json({
      error: 'البريد الإلكتروني أو اسم المستخدم لازم يكون 3 حروف على الأقل (أحرف إنجليزية، أرقام، أو @ . _ -)',
    });
  }
  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({ error: 'كلمة السر لازم تكون 8 حروف على الأقل' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    return res.status(409).json({ error: 'البريد/اسم المستخدم ده مستخدم بالفعل' });
  }

  const result = db
    .prepare(`
      INSERT INTO users (name, username, password_hash, role, points)
      VALUES (?, ?, ?, 'user', 0)
    `)
    .run(name, username, hashPassword(password));

  const user = db
    .prepare('SELECT id, name, username, role, points, is_banned, created_at FROM users WHERE id = ?')
    .get(Number(result.lastInsertRowid));

  const { token } = createSession(user.id);
  setSessionCookie(res, token);

  res.status(201).json({
    user: publicUser(user),
    freeMode: isFreeMode(),
  });
});

authRouter.post('/login', authLimiter, (req, res) => {
  const username = normalizeUsername(req.body?.username);
  const password = String(req.body?.password || '');

  if (!username || !password) {
    return res.status(400).json({ error: 'اكتب البريد/اسم المستخدم وكلمة السر' });
  }

  const user = db
    .prepare('SELECT id, name, username, password_hash, role, points, is_banned, created_at FROM users WHERE username = ?')
    .get(username);

  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'البيانات غير صحيحة — راجع اسم المستخدم وكلمة السر' });
  }

  const { token } = createSession(user.id);
  setSessionCookie(res, token);

  res.json({
    user: publicUser(user),
    freeMode: isFreeMode(),
  });
});

authRouter.post('/logout', (req, res) => {
  deleteSession(req.sessionToken);
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get('/me', (req, res) => {
  res.json({
    user: publicUser(req.user),
    freeMode: isFreeMode(),
  });
});
