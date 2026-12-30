import { Router } from 'express';
import { config } from '../config.js';
import { isFreeMode, db } from '../db.js';

export const publicRouter = Router();

publicRouter.get('/health', (_req, res) => {
  try {
    db.prepare('SELECT 1 AS ok').get();
    res.json({ status: 'ok', time: new Date().toISOString() });
  } catch {
    res.status(500).json({ status: 'error' });
  }
});

publicRouter.get('/config', (_req, res) => {
  const stats = db
    .prepare(`
      SELECT
        (SELECT COUNT(*) FROM users) AS totalUsers,
        (SELECT COUNT(*) FROM orders) AS totalOrders,
        (SELECT COUNT(*) FROM orders WHERE status = 'completed') AS completedOrders
    `)
    .get();

  res.json({
    site: config.site,
    freeMode: isFreeMode(),
    serviceCategories: config.serviceCategories,
    packages: config.packages,
    faq: config.faq,
    stats: {
      totalUsers: stats?.totalUsers || 0,
      totalOrders: stats?.totalOrders || 0,
      completedOrders: stats?.completedOrders || 0,
    },
  });
});
