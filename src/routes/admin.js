import { Router } from 'express';
import {
  db,
  isFreeMode,
  setSetting,
  withTransaction,
  generateRechargeCode,
} from '../db.js';
import { requireAdmin, deleteUserSessions, publicUser } from '../auth.js';

export const adminRouter = Router();

adminRouter.use(requireAdmin);

adminRouter.get('/stats', (_req, res) => {
  const counts = db
    .prepare(`
      SELECT
        (SELECT COUNT(*) FROM users) AS totalUsers,
        (SELECT COUNT(*) FROM users WHERE is_banned = 1) AS bannedUsers,
        (SELECT COALESCE(SUM(points), 0) FROM users) AS totalPoints,
        (SELECT COUNT(*) FROM orders) AS totalOrders,
        (SELECT COUNT(*) FROM orders WHERE status IN ('pending', 'in_progress')) AS activeOrders,
        (SELECT COUNT(*) FROM orders WHERE status = 'completed') AS completedOrders,
        (SELECT COUNT(*) FROM recharge_codes WHERE is_active = 1) AS activeCodes,
        (SELECT COALESCE(SUM(uses_count), 0) FROM recharge_codes) AS totalRedemptions
    `)
    .get();

  res.json({
    ...counts,
    freeMode: isFreeMode(),
  });
});

adminRouter.patch('/settings', (req, res) => {
  if (typeof req.body?.freeMode !== 'boolean') {
    return res.status(400).json({ error: 'قيمة freeMode لازم تكون true أو false' });
  }
  setSetting('free_mode', req.body.freeMode ? 'true' : 'false');
  res.json({
    ok: true,
    freeMode: isFreeMode(),
  });
});

adminRouter.get('/users', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  let rows;
  if (q) {
    const like = `%${q}%`;
    rows = db
      .prepare(`
        SELECT id, name, username, role, points, is_banned, created_at
        FROM users
        WHERE lower(name) LIKE ? OR lower(username) LIKE ?
        ORDER BY id DESC
        LIMIT 200
      `)
      .all(like, like);
  } else {
    rows = db
      .prepare(`
        SELECT id, name, username, role, points, is_banned, created_at
        FROM users
        ORDER BY id DESC
        LIMIT 200
      `)
      .all();
  }

  res.json({
    users: rows.map(publicUser),
  });
});

adminRouter.patch('/users/:id', (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ error: 'رقم المستخدم غير صحيح' });
  }

  const target = db
    .prepare('SELECT id, name, username, role, points, is_banned, created_at FROM users WHERE id = ?')
    .get(userId);
  if (!target) {
    return res.status(404).json({ error: 'المستخدم غير موجود' });
  }

  let newPoints = target.points;
  let newBanned = target.is_banned;

  if (req.body?.points !== undefined) {
    const p = Number(req.body.points);
    if (!Number.isInteger(p) || p < 0 || p > 1_000_000) {
      return res.status(400).json({ error: 'عدد النقاط لازم يكون رقم صحيح بين 0 و 1,000,000' });
    }
    newPoints = p;
  } else if (req.body?.pointsDelta !== undefined) {
    const d = Number(req.body.pointsDelta);
    if (!Number.isInteger(d) || Math.abs(d) > 100_000) {
      return res.status(400).json({ error: 'قيمة التعديل غير صحيحة' });
    }
    newPoints = Math.max(0, target.points + d);
  }

  if (req.body?.isBanned !== undefined) {
    if (target.id === req.user.id && req.body.isBanned) {
      return res.status(400).json({ error: 'لا يمكنك حظر حسابك الشخصي' });
    }
    newBanned = req.body.isBanned ? 1 : 0;
  }

  db.prepare('UPDATE users SET points = ?, is_banned = ? WHERE id = ?').run(
    newPoints,
    newBanned,
    userId
  );

  if (newBanned === 1) {
    deleteUserSessions(userId);
  }

  const updated = db
    .prepare('SELECT id, name, username, role, points, is_banned, created_at FROM users WHERE id = ?')
    .get(userId);

  res.json({ ok: true, user: publicUser(updated) });
});

adminRouter.get('/codes', (_req, res) => {
  const rows = db
    .prepare(`
      SELECT c.*, u.name AS creator_name
      FROM recharge_codes c
      LEFT JOIN users u ON u.id = c.created_by
      ORDER BY c.id DESC
      LIMIT 200
    `)
    .all();

  res.json({
    codes: rows.map((r) => ({
      id: r.id,
      code: r.code,
      points: r.points,
      maxUses: r.max_uses,
      usesCount: r.uses_count,
      isActive: Boolean(r.is_active),
      expiresAt: r.expires_at,
      note: r.note,
      creatorName: r.creator_name || '—',
      createdAt: r.created_at,
    })),
  });
});

adminRouter.post('/codes', (req, res) => {
  const points = Number(req.body?.points);
  const maxUses = Number(req.body?.maxUses ?? 1);
  const customCode = String(req.body?.code || '').trim().toUpperCase();
  const note = String(req.body?.note || '').trim().slice(0, 120);
  const expiresDays = req.body?.expiresDays ? Number(req.body.expiresDays) : 0;

  if (!Number.isInteger(points) || points < 1 || points > 100_000) {
    return res.status(400).json({ error: 'عدد النقاط لازم يكون رقم صحيح أكبر من 0' });
  }
  if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 10_000) {
    return res.status(400).json({ error: 'عدد مرات الاستخدام لازم يكون رقم صحيح أكبر من 0' });
  }

  let code = customCode || generateRechargeCode('NOVA');
  if (!/^[A-Z0-9_-]{4,40}$/.test(code)) {
    return res.status(400).json({
      error: 'صيغة الكود غير صحيحة (حروف إنجليزية كبيرة وأرقام و - أو _ فقط)',
    });
  }

  let expiresAt = null;
  if (Number.isFinite(expiresDays) && expiresDays > 0 && expiresDays <= 3650) {
    expiresAt = new Date(Date.now() + expiresDays * 86400_000)
      .toISOString()
      .replace('T', ' ')
      .slice(0, 19);
  }

  try {
    const ins = db
      .prepare(`
        INSERT INTO recharge_codes (code, points, max_uses, note, expires_at, created_by)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(code, points, maxUses, note, expiresAt, req.user.id);

    const row = db
      .prepare('SELECT * FROM recharge_codes WHERE id = ?')
      .get(Number(ins.lastInsertRowid));

    res.status(201).json({
      ok: true,
      code: {
        id: row.id,
        code: row.code,
        points: row.points,
        maxUses: row.max_uses,
        usesCount: row.uses_count,
        isActive: Boolean(row.is_active),
        expiresAt: row.expires_at,
        note: row.note,
        createdAt: row.created_at,
      },
    });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'الكود ده موجود بالفعل، اختر كود تاني' });
    }
    res.status(500).json({ error: 'حصل خطأ أثناء إنشاء الكود' });
  }
});

adminRouter.delete('/codes/:id', (req, res) => {
  const codeId = Number(req.params.id);
  if (!Number.isInteger(codeId) || codeId <= 0) {
    return res.status(400).json({ error: 'رقم الكود غير صحيح' });
  }
  const del = db.prepare('DELETE FROM recharge_codes WHERE id = ?').run(codeId);
  if (del.changes === 0) {
    return res.status(404).json({ error: 'الكود غير موجود' });
  }
  res.json({ ok: true });
});

adminRouter.get('/orders', (_req, res) => {
  const rows = db
    .prepare(`
      SELECT o.*, u.name AS user_name, u.username AS user_username
      FROM orders o
      JOIN users u ON u.id = o.user_id
      ORDER BY o.id DESC
      LIMIT 150
    `)
    .all();

  res.json({
    orders: rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      userName: r.user_name,
      userUsername: r.user_username,
      category: r.category,
      title: r.title,
      details: r.details,
      contact: r.contact,
      status: r.status,
      progress: r.progress,
      pointsSpent: r.points_spent,
      refunded: Boolean(r.refunded),
      adminNote: r.admin_note,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
  });
});

adminRouter.patch('/orders/:id', (req, res) => {
  const orderId = Number(req.params.id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({ error: 'رقم الطلب غير صحيح' });
  }

  const allowedStatuses = ['pending', 'in_progress', 'completed', 'cancelled'];
  const status = req.body?.status;
  const adminNote =
    req.body?.adminNote !== undefined ? String(req.body.adminNote).trim().slice(0, 500) : undefined;
  let progress =
    req.body?.progress !== undefined ? Number(req.body.progress) : undefined;

  if (status !== undefined && !allowedStatuses.includes(status)) {
    return res.status(400).json({ error: 'حالة الطلب غير صحيحة' });
  }
  if (progress !== undefined && (!Number.isFinite(progress) || progress < 0 || progress > 100)) {
    return res.status(400).json({ error: 'نسبة التقدم لازم تكون بين 0 و 100' });
  }

  try {
    const updated = withTransaction(() => {
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
      if (!order) {
        const err = new Error('الطلب غير موجود');
        err.status = 404;
        throw err;
      }

      const nextStatus = status ?? order.status;
      let nextProgress = progress !== undefined ? Math.round(progress) : order.progress;
      if (nextStatus === 'completed') nextProgress = 100;
      if (nextStatus === 'pending' && progress === undefined) nextProgress = 10;
      if (nextStatus === 'in_progress' && nextProgress < 25 && progress === undefined) nextProgress = 50;

      const nextNote = adminNote !== undefined ? adminNote : order.admin_note;
      let nextRefunded = order.refunded;

      if (nextStatus === 'cancelled' && !order.refunded && order.points_spent > 0) {
        db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(
          order.points_spent,
          order.user_id
        );
        nextRefunded = 1;
      }

      db.prepare(`
        UPDATE orders
        SET status = ?, progress = ?, admin_note = ?, refunded = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(nextStatus, nextProgress, nextNote, nextRefunded, orderId);

      return db.prepare(`
        SELECT o.*, u.name AS user_name, u.username AS user_username
        FROM orders o
        JOIN users u ON u.id = o.user_id
        WHERE o.id = ?
      `).get(orderId);
    });

    res.json({
      ok: true,
      order: {
        id: updated.id,
        userId: updated.user_id,
        userName: updated.user_name,
        userUsername: updated.user_username,
        category: updated.category,
        title: updated.title,
        details: updated.details,
        contact: updated.contact,
        status: updated.status,
        progress: updated.progress,
        pointsSpent: updated.points_spent,
        refunded: Boolean(updated.refunded),
        adminNote: updated.admin_note,
        createdAt: updated.created_at,
        updatedAt: updated.updated_at,
      },
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'حصل خطأ في تحديث الطلب' });
  }
});
