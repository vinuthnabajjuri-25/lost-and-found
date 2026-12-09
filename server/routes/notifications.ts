import { Router } from 'express';
import { db } from '../db.ts';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';

const router = Router();

router.get('/', requireAuth, (req: AuthRequest, res) => {
  const notifications = db
    .prepare(`SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`)
    .all(req.user!.id);
  const unreadRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0`)
    .get(req.user!.id) as { cnt: number };
  res.json({ notifications, unreadCount: unreadRow.cnt });
});

router.put('/:id/read', requireAuth, (req: AuthRequest, res) => {
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`).run(
    Number(req.params.id),
    req.user!.id
  );
  res.json({ ok: true });
});

router.put('/read-all', requireAuth, (req: AuthRequest, res) => {
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`).run(req.user!.id);
  res.json({ ok: true });
});

export default router;
