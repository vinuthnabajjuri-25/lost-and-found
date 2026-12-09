import { Router } from 'express';
import { db, getMatchingWeights } from '../db.ts';
import { AuthRequest, requireAdmin, requireAuth } from '../middleware/auth.ts';
import { hasGeminiKey } from '../ai/agents.ts';

const router = Router();

router.get('/stats', (_req, res) => {
  const lostCount = (db.prepare(`SELECT COUNT(*) as cnt FROM lost_items`).get() as { cnt: number }).cnt;
  const foundCount = (db.prepare(`SELECT COUNT(*) as cnt FROM found_items`).get() as { cnt: number }).cnt;
  const recoveryCount = (db.prepare(`SELECT COUNT(*) as cnt FROM recovery_records`).get() as { cnt: number }).cnt;
  const userCount = (db.prepare(`SELECT COUNT(*) as cnt FROM users`).get() as { cnt: number }).cnt;
  const matchCount = (
    db.prepare(`SELECT COUNT(*) as cnt FROM ai_matches WHERE total_score >= 48`).get() as { cnt: number }
  ).cnt;

  res.json({
    totalLost: lostCount,
    totalFound: foundCount,
    successfulRecoveries: recoveryCount,
    activeUsers: userCount,
    potentialMatches: matchCount,
    aiEngineStatus: hasGeminiKey() ? 'ai_model' : 'fallback_engine',
    aiModelName: hasGeminiKey()
      ? process.env.GEMINI_MODEL || 'gemini-2.0-flash'
      : 'Local Multi-Agent Fallback (CV Hash/Histogram + TF-IDF NLP)',
  });
});

router.get('/dashboard/user', requireAuth, (req: AuthRequest, res) => {
  const uid = req.user!.id;
  const myLost = db.prepare(`SELECT * FROM lost_items WHERE user_id = ? ORDER BY created_at DESC`).all(uid);
  const myFound = db.prepare(`SELECT * FROM found_items WHERE user_id = ? ORDER BY created_at DESC`).all(uid);
  const myMatches = db
    .prepare(
      `SELECT m.*,
              l.item_name as lost_item_name, l.image_url as lost_image_url, l.user_id as lost_user_id, l.location_name as lost_location_name,
              f.item_name as found_item_name, f.image_url as found_image_url, f.user_id as found_user_id, f.location_name as found_location_name
       FROM ai_matches m
       JOIN lost_items l ON l.id = m.lost_item_id
       JOIN found_items f ON f.id = m.found_item_id
       WHERE (l.user_id = ? OR f.user_id = ?) AND l.category = f.category AND m.total_score >= 40
       ORDER BY m.total_score DESC`
    )
    .all(uid, uid);
  const myVerifications = db
    .prepare(
      `SELECT v.*, l.item_name as lost_item_name, f.item_name as found_item_name
       FROM verification_requests v
       JOIN lost_items l ON l.id = v.lost_item_id
       JOIN found_items f ON f.id = v.found_item_id
       WHERE v.claimant_user_id = ? OR v.finder_user_id = ?
       ORDER BY v.created_at DESC`
    )
    .all(uid, uid);

  const recoveredCount =
    myLost.filter((i: Record<string, unknown>) => i.status === 'recovered').length +
    myFound.filter((i: Record<string, unknown>) => i.status === 'recovered').length;

  res.json({
    stats: {
      totalReports: myLost.length + myFound.length,
      lostCount: myLost.length,
      foundCount: myFound.length,
      potentialMatches: myMatches.length,
      recoveredCount,
    },
    myLost,
    myFound,
    myMatches,
    myVerifications,
  });
});

router.get('/dashboard/admin', requireAdmin, (_req, res) => {
  const totalUsers = (db.prepare(`SELECT COUNT(*) as cnt FROM users`).get() as { cnt: number }).cnt;
  const totalLost = (db.prepare(`SELECT COUNT(*) as cnt FROM lost_items`).get() as { cnt: number }).cnt;
  const totalFound = (db.prepare(`SELECT COUNT(*) as cnt FROM found_items`).get() as { cnt: number }).cnt;
  const recoveries = (db.prepare(`SELECT COUNT(*) as cnt FROM recovery_records`).get() as { cnt: number }).cnt;
  const pendingVerifications = (
    db
      .prepare(`SELECT COUNT(*) as cnt FROM verification_requests WHERE status IN ('pending_review', 'disputed')`)
      .get() as { cnt: number }
  ).cnt;

  const users = db
    .prepare(`SELECT id, name, email, role, city, is_suspended, created_at FROM users ORDER BY created_at DESC`)
    .all();

  const lostReports = db
    .prepare(
      `SELECT l.*, u.name as reporter_name, 'lost' as item_type FROM lost_items l JOIN users u ON u.id = l.user_id ORDER BY l.created_at DESC`
    )
    .all();

  const foundReports = db
    .prepare(
      `SELECT f.*, u.name as reporter_name, 'found' as item_type FROM found_items f JOIN users u ON u.id = f.user_id ORDER BY f.created_at DESC`
    )
    .all();

  const recentMatches = db
    .prepare(
      `SELECT m.id, m.total_score, m.image_score, m.description_score, m.location_score, m.date_score,
              m.tier, m.engine_mode, m.model_name, m.status, m.created_at,
              l.item_name as lost_item_name, f.item_name as found_item_name
       FROM ai_matches m
       JOIN lost_items l ON l.id = m.lost_item_id
       JOIN found_items f ON f.id = m.found_item_id
       WHERE l.category = f.category
       ORDER BY m.created_at DESC LIMIT 30`
    )
    .all();

  const verifications = db
    .prepare(
      `SELECT v.*, l.item_name as lost_item_name, f.item_name as found_item_name,
              f.private_identifying_details, cu.name as claimant_name, fu.name as finder_name
       FROM verification_requests v
       JOIN lost_items l ON l.id = v.lost_item_id
       JOIN found_items f ON f.id = v.found_item_id
       JOIN users cu ON cu.id = v.claimant_user_id
       JOIN users fu ON fu.id = v.finder_user_id
       ORDER BY v.created_at DESC`
    )
    .all()
    .map((r: Record<string, unknown>) => ({
      ...r,
      ai_questions: JSON.parse(String(r.ai_questions || '[]')),
      claimant_answers: JSON.parse(String(r.claimant_answers || '[]')),
    }));

  // Analytics by category
  const categoryStats = db
    .prepare(
      `SELECT category,
              SUM(lost_cnt) as lost,
              SUM(found_cnt) as found
       FROM (
         SELECT category, COUNT(*) as lost_cnt, 0 as found_cnt FROM lost_items GROUP BY category
         UNION ALL
         SELECT category, 0 as lost_cnt, COUNT(*) as found_cnt FROM found_items GROUP BY category
       )
       GROUP BY category`
    )
    .all();

  // Match tier distribution
  const matchTierStats = db
    .prepare(`SELECT tier, COUNT(*) as count FROM ai_matches GROUP BY tier`)
    .all();

  res.json({
    stats: {
      totalUsers,
      totalLost,
      totalFound,
      recoveries,
      pendingVerifications,
    },
    users,
    reports: [...lostReports, ...foundReports],
    recentMatches,
    verifications,
    analytics: {
      categoryStats,
      matchTierStats,
    },
    weights: getMatchingWeights(),
    aiEngineStatus: hasGeminiKey() ? 'ai_model' : 'fallback_engine',
  });
});

router.patch('/admin/users/:id', requireAdmin, (req: AuthRequest, res) => {
  const targetId = Number(req.params.id);
  const { isSuspended, role } = req.body ?? {};
  if (targetId === req.user!.id && isSuspended) {
    res.status(400).json({ error: 'Cannot suspend your own admin account.' });
    return;
  }
  if (typeof isSuspended === 'boolean') {
    db.prepare(`UPDATE users SET is_suspended = ? WHERE id = ?`).run(isSuspended ? 1 : 0, targetId);
  }
  if (role === 'user' || role === 'admin') {
    db.prepare(`UPDATE users SET role = ? WHERE id = ?`).run(role, targetId);
  }
  res.json({ message: 'User updated.' });
});

router.patch('/admin/items/:type/:id/flag', requireAdmin, (req, res) => {
  const { type, id } = req.params;
  const { isFlagged, status } = req.body ?? {};
  const table = type === 'lost' ? 'lost_items' : type === 'found' ? 'found_items' : null;
  if (!table) {
    res.status(400).json({ error: 'Invalid item type.' });
    return;
  }
  if (typeof isFlagged === 'boolean') {
    db.prepare(`UPDATE ${table} SET is_flagged = ? WHERE id = ?`).run(isFlagged ? 1 : 0, Number(id));
  }
  if (status) {
    db.prepare(`UPDATE ${table} SET status = ? WHERE id = ?`).run(String(status), Number(id));
  }
  res.json({ message: 'Item moderation status updated.' });
});

export default router;
