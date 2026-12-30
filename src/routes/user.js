import { Router } from 'express';
import { db, isFreeMode, withTransaction } from '../db.js';
import { config } from '../config.js';
import { requireAuth, createRateLimiter, publicUser } from '../auth.js';

export const userRouter = Router();

const redeemLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 15,
  message: 'محاولات تفعيل كثيرة، انتظر دقيقة وجرّب تاني',
});

function formatOrder(row) {
  return {
    id: row.id,
    userId: row.user_id,
    category: row.category,
    title: row.title,
    details: row.details,
    contact: row.contact,
    status: row.status,
    progress: row.progress,
    pointsSpent: row.points_spent,
    refunded: Boolean(row.refunded),
    adminNote: row.admin_note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

userRouter.post('/redeem', requireAuth, redeemLimiter, (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!code || code.length < 4 || code.length > 64) {
    return res.status(400).json({ error: 'اكتب كود الشحن بشكل صحيح' });
  }

  try {
    const outcome = withTransaction(() => {
      const row = db
        .prepare('SELECT * FROM recharge_codes WHERE code = ?')
        .get(code);

      if (!row || !row.is_active) {
        const err = new Error('الكود غير صحيح أو غير مفعّل');
        err.status = 404;
        throw err;
      }
      if (row.expires_at && row.expires_at <= new Date().toISOString().replace('T', ' ').slice(0, 19)) {
        const err = new Error('انتهت صلاحية كود الشحن ده');
        err.status = 400;
        throw err;
      }
      if (row.uses_count >= row.max_uses) {
        const err = new Error('الكود ده استُخدم بالكامل بالفعل');
        err.status = 400;
        throw err;
      }

      const already = db
        .prepare('SELECT id FROM code_redemptions WHERE code_id = ? AND user_id = ?')
        .get(row.id, req.user.id);
      if (already) {
        const err = new Error('أنت فعّلت الكود ده قبل كده');
        err.status = 400;
        throw err;
      }

      db.prepare('UPDATE recharge_codes SET uses_count = uses_count + 1 WHERE id = ?').run(row.id);
      db.prepare(
        'INSERT INTO code_redemptions (code_id, user_id, points) VALUES (?, ?, ?)'
      ).run(row.id, req.user.id, row.points);
      db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(row.points, req.user.id);

      const updatedUser = db
        .prepare('SELECT id, name, username, role, points, is_banned, created_at FROM users WHERE id = ?')
        .get(req.user.id);

      return { addedPoints: row.points, user: updatedUser };
    });

    res.json({
      ok: true,
      addedPoints: outcome.addedPoints,
      user: publicUser(outcome.user),
      message: `تم التفعيل بنجاح! أُضيفت ${outcome.addedPoints} نقطة لرصيدك.`,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'حصل خطأ أثناء التفعيل' });
  }
});

userRouter.get('/orders', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 50')
    .all(req.user.id);

  res.json({
    orders: rows.map(formatOrder),
    freeMode: isFreeMode(),
  });
});

userRouter.post('/orders', requireAuth, (req, res) => {
  const categoryId = String(req.body?.category || '').trim();
  const title = String(req.body?.title || '').trim();
  const details = String(req.body?.details || '').trim();
  const contact = String(req.body?.contact || '').trim();

  const cat = config.serviceCategories.find((c) => c.id === categoryId);
  if (!cat) {
    return res.status(400).json({ error: 'اختار نوع الخدمة بشكل صحيح' });
  }
  if (title.length < 3 || title.length > 120) {
    return res.status(400).json({ error: 'اكتب عنوان واضح للطلب (من 3 إلى 120 حرف)' });
  }
  if (details.length > 2000) {
    return res.status(400).json({ error: 'التفاصيل طويلة جدًا (الحد الأقصى 2000 حرف)' });
  }
  if (contact.length > 120) {
    return res.status(400).json({ error: 'وسيلة التواصل طويلة جدًا' });
  }

  const free = isFreeMode() || req.user.role === 'admin';
  const cost = free ? 0 : cat.cost;

  try {
    const outcome = withTransaction(() => {
      const freshUser = db
        .prepare('SELECT id, name, username, role, points, is_banned, created_at FROM users WHERE id = ?')
        .get(req.user.id);

      if (!freshUser || freshUser.is_banned) {
        const err = new Error('الحساب غير متاح لتقديم طلبات حاليًا');
        err.status = 403;
        throw err;
      }

      if (cost > 0) {
        const deduct = db
          .prepare('UPDATE users SET points = points - ? WHERE id = ? AND points >= ?')
          .run(cost, req.user.id, cost);
        if (deduct.changes === 0) {
          const err = new Error(
            `رصيدك مش كافي (الخدمة تحتاج ${cost} نقطة) — فعّل كود شحن أو تواصل مع الدعم`
          );
          err.status = 400;
          throw err;
        }
      }

      const ins = db
        .prepare(`
          INSERT INTO orders (user_id, category, title, details, contact, status, progress, points_spent)
          VALUES (?, ?, ?, ?, ?, 'pending', 10, ?)
        `)
        .run(req.user.id, cat.id, title, details, contact, cost);

      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(ins.lastInsertRowid));
      const updatedUser = db
        .prepare('SELECT id, name, username, role, points, is_banned, created_at FROM users WHERE id = ?')
        .get(req.user.id);

      return { order, user: updatedUser };
    });

    res.status(201).json({
      order: formatOrder(outcome.order),
      user: publicUser(outcome.user),
      freeMode: isFreeMode(),
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'حصل خطأ في إرسال الطلب' });
  }
});

userRouter.post('/orders/:id/cancel', requireAuth, (req, res) => {
  const orderId = Number(req.params.id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({ error: 'رقم الطلب غير صحيح' });
  }

  try {
    const outcome = withTransaction(() => {
      const order = db
        .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
        .get(orderId, req.user.id);

      if (!order) {
        const err = new Error('الطلب غير موجود');
        err.status = 404;
        throw err;
      }
      if (order.status === 'completed' || order.status === 'cancelled') {
        const err = new Error('لا يمكن إلغاء هذا الطلب في حالته الحالية');
        err.status = 400;
        throw err;
      }

      const refund = order.refunded ? 0 : order.points_spent;
      db.prepare(`
        UPDATE orders
        SET status = 'cancelled', refunded = 1, updated_at = datetime('now')
        WHERE id = ?
      `).run(orderId);

      if (refund > 0) {
        db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(refund, req.user.id);
      }

      const updatedOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
      const updatedUser = db
        .prepare('SELECT id, name, username, role, points, is_banned, created_at FROM users WHERE id = ?')
        .get(req.user.id);

      return { order: updatedOrder, user: updatedUser, refundedPoints: refund };
    });

    res.json({
      ok: true,
      order: formatOrder(outcome.order),
      user: publicUser(outcome.user),
      refundedPoints: outcome.refundedPoints,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'حصل خطأ أثناء الإلغاء' });
  }
});
