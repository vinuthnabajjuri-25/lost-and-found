import { Router } from 'express';
import { db, getMatchingWeights } from '../db.ts';
import { AuthRequest, optionalAuth, requireAdmin, requireAuth } from '../middleware/auth.ts';
import { rerunAllMatches } from '../ai/orchestrator.ts';

const router = Router();

router.get('/weights', (_req, res) => {
  res.json({ weights: getMatchingWeights() });
});

router.put('/weights', requireAdmin, async (req, res) => {
  const { image, description, location, date } = req.body ?? {};
  const w = {
    image: Math.max(0, Number(image) || 0),
    description: Math.max(0, Number(description) || 0),
    location: Math.max(0, Number(location) || 0),
    date: Math.max(0, Number(date) || 0),
  };
  const total = w.image + w.description + w.location + w.date;
  if (total <= 0) {
    res.status(400).json({ error: 'At least one weight must be positive.' });
    return;
  }
  const normalized = {
    image: Number((w.image / total).toFixed(4)),
    description: Number((w.description / total).toFixed(4)),
    location: Number((w.location / total).toFixed(4)),
    date: Number((w.date / total).toFixed(4)),
  };
  db.prepare(`INSERT OR REPLACE INTO platform_settings (key, value) VALUES ('matching_weights', ?)`).run(
    JSON.stringify(normalized)
  );
  const recalculated = await rerunAllMatches();
  res.json({ weights: normalized, recalculated, message: 'Weights updated and AI matches recalculated.' });
});

router.post('/recalculate', requireAuth, async (_req, res) => {
  const recalculated = await rerunAllMatches();
  res.json({ recalculated, message: `Recalculated ${recalculated} candidate pair(s).` });
});

router.get('/', optionalAuth, (req: AuthRequest, res) => {
  const category = String(req.query.category || '');
  const tier = String(req.query.tier || '');
  const minScore = Number(req.query.minScore || 0);
  const location = String(req.query.location || '').trim().toLowerCase();
  const fromDate = String(req.query.fromDate || '');
  const mineOnly = req.query.mineOnly === 'true';

  const rows = db
    .prepare(
      `SELECT
        m.*,
        l.user_id as lost_user_id, l.item_name as lost_item_name, l.category as lost_category,
        l.description as lost_description, l.image_url as lost_image_url, l.lost_date,
        l.location_name as lost_location_name, l.latitude as lost_lat, l.longitude as lost_lng,
        l.status as lost_status, l.is_demo as lost_is_demo,
        f.user_id as found_user_id, f.item_name as found_item_name, f.category as found_category,
        f.description as found_description, f.image_url as found_image_url, f.found_date,
        f.location_name as found_location_name, f.latitude as found_lat, f.longitude as found_lng,
        f.status as found_status, f.is_demo as found_is_demo,
        lu.name as lost_reporter_name, fu.name as found_reporter_name
      FROM ai_matches m
      JOIN lost_items l ON l.id = m.lost_item_id
      JOIN found_items f ON f.id = m.found_item_id
      JOIN users lu ON lu.id = l.user_id
      JOIN users fu ON fu.id = f.user_id
      WHERE l.category = f.category
      ORDER BY m.total_score DESC, m.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const filtered = rows
    .filter((r) => {
      if (category && category !== 'All' && r.lost_category !== category && r.found_category !== category) return false;
      if (tier && tier !== 'All' && r.tier !== tier) return false;
      if (minScore > 0 && Number(r.total_score) < minScore) return false;
      if (location) {
        const locHay = `${r.lost_location_name} ${r.found_location_name}`.toLowerCase();
        if (!locHay.includes(location)) return false;
      }
      if (fromDate && String(r.lost_date) < fromDate && String(r.found_date) < fromDate) return false;
      if (mineOnly && req.user) {
        if (r.lost_user_id !== req.user.id && r.found_user_id !== req.user.id) return false;
      }
      return true;
    })
    .map((r) => ({
      ...r,
      agent_traces: JSON.parse(String(r.agent_traces || '[]')),
      weights_used: JSON.parse(String(r.weights_used || '{}')),
      is_demo: Boolean(r.lost_is_demo || r.found_is_demo),
    }));

  res.json({ matches: filtered, weights: getMatchingWeights() });
});

router.get('/:id', optionalAuth, (req: AuthRequest, res) => {
  const row = db
    .prepare(
      `SELECT
        m.*,
        l.user_id as lost_user_id, l.item_name as lost_item_name, l.category as lost_category,
        l.description as lost_description, l.image_url as lost_image_url, l.lost_date,
        l.location_name as lost_location_name, l.latitude as lost_lat, l.longitude as lost_lng,
        l.status as lost_status, l.is_demo as lost_is_demo,
        f.user_id as found_user_id, f.item_name as found_item_name, f.category as found_category,
        f.description as found_description, f.image_url as found_image_url, f.found_date,
        f.location_name as found_location_name, f.latitude as found_lat, f.longitude as found_lng,
        f.status as found_status, f.is_demo as found_is_demo
      FROM ai_matches m
      JOIN lost_items l ON l.id = m.lost_item_id
      JOIN found_items f ON f.id = m.found_item_id
      WHERE m.id = ?`
    )
    .get(Number(req.params.id)) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Match record not found.' });
    return;
  }

  res.json({
    match: {
      ...row,
      agent_traces: JSON.parse(String(row.agent_traces || '[]')),
      weights_used: JSON.parse(String(row.weights_used || '{}')),
      is_demo: Boolean(row.lost_is_demo || row.found_is_demo),
    },
  });
});

export default router;
