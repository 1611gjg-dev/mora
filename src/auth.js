import crypto from 'node:crypto';
import { db } from './db.js';
import { config } from './config.js';

export const SESSION_COOKIE = 'nova_sid';

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + config.sessionDays * 86400_000)
    .toISOString()
    .replace('T', ' ')
    .slice(0, 19);

  db.prepare(`
    INSERT INTO sessions (token_hash, user_id, expires_at)
    VALUES (?, ?, ?)
  `).run(tokenHash, userId, expiresAt);

  return { token, expiresAt };
}

export function setSessionCookie(res, token) {
  const maxAge = config.sessionDays * 86400;
  const secure = config.isProd ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
  );
}

export function clearSessionCookie(res) {
  const secure = config.isProd ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
  );
}

export function getTokenFromRequest(req) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const cookies = parseCookies(req);
  return cookies[SESSION_COOKIE] || null;
}

export function deleteSession(token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
}

export function deleteUserSessions(userId) {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export function attachUser(req, _res, next) {
  req.user = null;
  req.sessionToken = null;

  const token = getTokenFromRequest(req);
  if (!token) return next();

  const row = db
    .prepare(`
      SELECT u.id, u.name, u.username, u.role, u.points, u.is_banned, u.created_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > datetime('now')
      LIMIT 1
    `)
    .get(sha256(token));

  if (row) {
    req.user = row;
    req.sessionToken = token;
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'يجب تسجيل الدخول أولاً' });
  }
  if (req.user.is_banned) {
    return res.status(403).json({
      error: `حسابك محظور حاليًا — تواصل مع الإدارة على ${config.site.telegramHandle}`,
    });
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'يجب تسجيل الدخول أولاً' });
  }
  if (req.user.is_banned || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'هذه الصفحة متاحة للإدارة فقط' });
  }
  next();
}

// محدّد معدل طلبات بسيط في الذاكرة لحماية مسارات الدخول وتفعيل الأكواد
export function createRateLimiter({ windowMs, max, message }) {
  const buckets = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= now) buckets.delete(key);
    }
  }, Math.max(windowMs, 60_000)).unref?.();

  return (req, res, next) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({
        error: message || 'عدد المحاولات كبير جدًا، جرّب تاني بعد دقيقة',
      });
    }
    next();
  };
}

export function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    username: u.username,
    role: u.role,
    points: u.points,
    isBanned: Boolean(u.is_banned),
    createdAt: u.created_at,
  };
}
