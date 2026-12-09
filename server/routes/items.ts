import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { db } from '../db.ts';
import { AuthRequest, optionalAuth, requireAuth } from '../middleware/auth.ts';
import { analyzeImageSignature, haversineKm } from '../ai/agents.ts';
import { runMatchingForFoundItem, runMatchingForLostItem } from '../ai/orchestrator.ts';

const router = Router();

const uploadsDir = path.join(process.cwd(), 'server', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname).toLowerCase() || '.jpg';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed.'));
  },
});

function sanitizeFoundItem(row: Record<string, unknown>, viewer?: AuthRequest['user']) {
  const isOwnerOrAdmin = viewer && (viewer.role === 'admin' || viewer.id === row.user_id);
  const copy = { ...row };
  if (!isOwnerOrAdmin) {
    delete copy.private_identifying_details;
    delete copy.contact_info;
    copy.has_private_details = Boolean(row.private_identifying_details);
  }
  return copy;
}

function sanitizeLostItem(row: Record<string, unknown>, viewer?: AuthRequest['user']) {
  const isOwnerOrAdmin = viewer && (viewer.role === 'admin' || viewer.id === row.user_id);
  const copy = { ...row };
  if (!isOwnerOrAdmin) {
    delete copy.contact_info;
  }
  return copy;
}

router.post('/upload', requireAuth, upload.single('image'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No image file provided.' });
    return;
  }
  res.json({ imageUrl: `/uploads/${req.file.filename}` });
});

router.get('/', optionalAuth, (req: AuthRequest, res) => {
  const type = String(req.query.type || 'all');
  const category = String(req.query.category || '');
  const search = String(req.query.search || '').trim().toLowerCase();
  const status = String(req.query.status || '');
  const lat = req.query.lat ? Number(req.query.lat) : null;
  const lng = req.query.lng ? Number(req.query.lng) : null;
  const radiusKm = req.query.radiusKm ? Number(req.query.radiusKm) : null;

  const filterList = (rows: Array<Record<string, unknown>>, itemType: 'lost' | 'found') => {
    return rows
      .filter((r) => {
        if (category && category !== 'All' && r.category !== category) return false;
        if (status && status !== 'All' && r.status !== status) return false;
        if (search) {
          const hay = `${r.item_name} ${r.description} ${r.location_name} ${r.category}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        if (lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng) && radiusKm && radiusKm > 0) {
          const dist = haversineKm(lat, lng, Number(r.latitude), Number(r.longitude));
          if (dist > radiusKm) return false;
          r.distance_km = Number(dist.toFixed(2));
        }
        return true;
      })
      .map((r) => ({
        ...(itemType === 'found' ? sanitizeFoundItem(r, req.user) : sanitizeLostItem(r, req.user)),
        item_type: itemType,
      }));
  };

  let lost: Array<Record<string, unknown>> = [];
  let found: Array<Record<string, unknown>> = [];

  if (type === 'all' || type === 'lost') {
    const rows = db
      .prepare(
        `SELECT l.*, u.name as reporter_name FROM lost_items l JOIN users u ON u.id = l.user_id ORDER BY l.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;
    lost = filterList(rows, 'lost');
  }

  if (type === 'all' || type === 'found') {
    const rows = db
      .prepare(
        `SELECT f.*, u.name as reporter_name FROM found_items f JOIN users u ON u.id = f.user_id ORDER BY f.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;
    found = filterList(rows, 'found');
  }

  const combined = [...lost, ...found].sort(
    (a, b) => new Date(String(b.created_at)).getTime() - new Date(String(a.created_at)).getTime()
  );

  res.json({ items: combined, lostCount: lost.length, foundCount: found.length });
});

router.get('/:type/:id', optionalAuth, (req: AuthRequest, res) => {
  const { type, id } = req.params;
  if (type !== 'lost' && type !== 'found') {
    res.status(400).json({ error: 'Invalid item type.' });
    return;
  }
  const table = type === 'lost' ? 'lost_items' : 'found_items';
  const row = db
    .prepare(`SELECT t.*, u.name as reporter_name FROM ${table} t JOIN users u ON u.id = t.user_id WHERE t.id = ?`)
    .get(Number(id)) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Item report not found.' });
    return;
  }

  const sanitized = type === 'found' ? sanitizeFoundItem(row, req.user) : sanitizeLostItem(row, req.user);
  res.json({ item: { ...sanitized, item_type: type } });
});

router.post('/lost', requireAuth, async (req: AuthRequest, res) => {
  const {
    itemName,
    category,
    description,
    imageUrl,
    lostDate,
    locationName,
    latitude,
    longitude,
    identifyingDetails = '',
    contactInfo = '',
  } = req.body ?? {};

  if (!itemName?.trim() || !category?.trim() || !description?.trim() || !lostDate || !locationName?.trim()) {
    res.status(400).json({ error: 'Item name, category, description, lost date, and location are required.' });
    return;
  }

  const finalImage = imageUrl?.trim() || '/demo-images/lost-wallet.jpg';
  const lat = Number(latitude) || 37.7749;
  const lng = Number(longitude) || -122.4194;
  const sig = await analyzeImageSignature(finalImage, category);

  const id = Number(
    db
      .prepare(
        `INSERT INTO lost_items (
          user_id, item_name, category, description, image_url, lost_date,
          location_name, latitude, longitude, identifying_details, contact_info,
          status, is_demo, ai_image_tags, ai_color_palette, image_hash
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 0, ?, ?, ?)`
      )
      .run(
        req.user!.id,
        String(itemName).trim(),
        String(category).trim(),
        String(description).trim(),
        finalImage,
        String(lostDate),
        String(locationName).trim(),
        lat,
        lng,
        String(identifyingDetails).trim(),
        String(contactInfo || req.user!.email).trim(),
        JSON.stringify(sig.tags),
        JSON.stringify(sig.palette),
        sig.dHash
      ).lastInsertRowid
  );

  const matches = await runMatchingForLostItem(id, true);
  if (matches.some((m) => m.totalScore >= 48)) {
    db.prepare(`UPDATE lost_items SET status = 'matched' WHERE id = ? AND status = 'active'`).run(id);
  }

  const item = db.prepare(`SELECT * FROM lost_items WHERE id = ?`).get(id);
  res.status(201).json({
    item,
    imageAnalysis: sig,
    matches,
    message:
      matches.length > 0
        ? `Report saved! FindIt AI found ${matches.length} potential match(es).`
        : 'Lost item report saved. AI will notify you automatically if a matching found item is reported.',
  });
});

router.post('/found', requireAuth, async (req: AuthRequest, res) => {
  const {
    itemName,
    category,
    description,
    imageUrl,
    foundDate,
    locationName,
    latitude,
    longitude,
    privateIdentifyingDetails = '',
    contactInfo = '',
  } = req.body ?? {};

  if (!itemName?.trim() || !category?.trim() || !description?.trim() || !foundDate || !locationName?.trim()) {
    res.status(400).json({ error: 'Item name, category, description, found date, and location are required.' });
    return;
  }

  if (!privateIdentifyingDetails?.trim()) {
    res.status(400).json({
      error:
        'Please provide private identifying characteristics (kept hidden from public) so ownership can be safely verified.',
    });
    return;
  }

  const finalImage = imageUrl?.trim() || '/demo-images/found-wallet.jpg';
  const lat = Number(latitude) || 37.7749;
  const lng = Number(longitude) || -122.4194;
  const sig = await analyzeImageSignature(finalImage, category);

  const id = Number(
    db
      .prepare(
        `INSERT INTO found_items (
          user_id, item_name, category, description, image_url, found_date,
          location_name, latitude, longitude, private_identifying_details, contact_info,
          status, is_demo, ai_image_tags, ai_color_palette, image_hash
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 0, ?, ?, ?)`
      )
      .run(
        req.user!.id,
        String(itemName).trim(),
        String(category).trim(),
        String(description).trim(),
        finalImage,
        String(foundDate),
        String(locationName).trim(),
        lat,
        lng,
        String(privateIdentifyingDetails).trim(),
        String(contactInfo || req.user!.email).trim(),
        JSON.stringify(sig.tags),
        JSON.stringify(sig.palette),
        sig.dHash
      ).lastInsertRowid
  );

  const matches = await runMatchingForFoundItem(id, true);
  if (matches.some((m) => m.totalScore >= 48)) {
    db.prepare(`UPDATE found_items SET status = 'matched' WHERE id = ? AND status = 'active'`).run(id);
  }

  const item = db.prepare(`SELECT * FROM found_items WHERE id = ?`).get(id);
  res.status(201).json({
    item,
    imageAnalysis: sig,
    matches,
    message:
      matches.length > 0
        ? `Found item saved (private notes secured)! FindIt AI found ${matches.length} potential owner report(s).`
        : 'Found item report saved with private verification notes secured.',
  });
});

router.put('/:type/:id', requireAuth, async (req: AuthRequest, res) => {
  const { type, id } = req.params;
  if (type !== 'lost' && type !== 'found') {
    res.status(400).json({ error: 'Invalid item type.' });
    return;
  }
  const table = type === 'lost' ? 'lost_items' : 'found_items';
  const existing = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(Number(id)) as
    | Record<string, unknown>
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Report not found.' });
    return;
  }
  if (existing.user_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'You do not have permission to edit this report.' });
    return;
  }

  const { itemName, category, description, locationName, status } = req.body ?? {};
  db.prepare(
    `UPDATE ${table} SET item_name = ?, category = ?, description = ?, location_name = ?, status = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(
    itemName?.trim() || existing.item_name,
    category?.trim() || existing.category,
    description?.trim() || existing.description,
    locationName?.trim() || existing.location_name,
    status || existing.status,
    Number(id)
  );

  if (type === 'lost') await runMatchingForLostItem(Number(id), false);
  else await runMatchingForFoundItem(Number(id), false);

  const updated = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(Number(id));
  res.json({ item: updated, message: 'Report updated and AI matches refreshed.' });
});

router.delete('/:type/:id', requireAuth, (req: AuthRequest, res) => {
  const { type, id } = req.params;
  if (type !== 'lost' && type !== 'found') {
    res.status(400).json({ error: 'Invalid item type.' });
    return;
  }
  const table = type === 'lost' ? 'lost_items' : 'found_items';
  const existing = db.prepare(`SELECT user_id FROM ${table} WHERE id = ?`).get(Number(id)) as
    | { user_id: number }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Report not found.' });
    return;
  }
  if (existing.user_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'You do not have permission to delete this report.' });
    return;
  }

  db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(Number(id));
  res.json({ message: 'Report deleted successfully.' });
});

export default router;
