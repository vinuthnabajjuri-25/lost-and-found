import { Router } from 'express';
import { db, createNotification } from '../db.ts';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';
import { evaluateVerificationAnswers, generateVerificationQuestions } from '../ai/agents.ts';

const router = Router();

router.post('/questions', requireAuth, async (req, res) => {
  const { matchId } = req.body ?? {};
  const match = db
    .prepare(
      `SELECT m.id, f.category, f.item_name, f.description, f.private_identifying_details
       FROM ai_matches m
       JOIN found_items f ON f.id = m.found_item_id
       WHERE m.id = ?`
    )
    .get(Number(matchId)) as
    | {
        id: number;
        category: string;
        item_name: string;
        description: string;
        private_identifying_details: string;
      }
    | undefined;

  if (!match) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }

  const generated = await generateVerificationQuestions(
    match.category,
    match.item_name,
    match.description,
    match.private_identifying_details
  );

  res.json(generated);
});

router.post('/', requireAuth, async (req: AuthRequest, res) => {
  const { matchId, questions, answers } = req.body ?? {};
  if (!matchId || !Array.isArray(answers) || answers.every((a) => !String(a).trim())) {
    res.status(400).json({ error: 'Please answer the ownership verification questions before submitting.' });
    return;
  }

  const match = db
    .prepare(
      `SELECT m.*, l.user_id as lost_user_id, l.item_name as lost_item_name,
              f.user_id as found_user_id, f.item_name as found_item_name, f.private_identifying_details
       FROM ai_matches m
       JOIN lost_items l ON l.id = m.lost_item_id
       JOIN found_items f ON f.id = m.found_item_id
       WHERE m.id = ?`
    )
    .get(Number(matchId)) as
    | {
        id: number;
        lost_item_id: number;
        found_item_id: number;
        lost_user_id: number;
        lost_item_name: string;
        found_user_id: number;
        found_item_name: string;
        private_identifying_details: string;
      }
    | undefined;

  if (!match) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }

  const qList = Array.isArray(questions) ? questions.map(String) : [];
  const aList = answers.map((a) => String(a).trim());

  const evaluation = await evaluateVerificationAnswers(qList, aList, match.private_identifying_details);

  const verificationId = Number(
    db
      .prepare(
        `INSERT INTO verification_requests (
          match_id, lost_item_id, found_item_id, claimant_user_id, finder_user_id,
          ai_questions, claimant_answers, private_comparison_summary, ai_verification_confidence, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review')`
      )
      .run(
        match.id,
        match.lost_item_id,
        match.found_item_id,
        req.user!.id,
        match.found_user_id,
        JSON.stringify(qList),
        JSON.stringify(aList),
        evaluation.summary,
        evaluation.confidence
      ).lastInsertRowid
  );

  db.prepare(`UPDATE ai_matches SET status = 'verification_requested' WHERE id = ?`).run(match.id);

  // Notify finder
  createNotification(
    match.found_user_id,
    'verification_requested',
    `Verification Claim: ${match.found_item_name}`,
    `${req.user!.name} submitted ownership answers for "${match.found_item_name}". Please review their claim against your private notes.`,
    '/dashboard?tab=verifications'
  );

  res.status(201).json({
    verificationId,
    aiConfidence: evaluation.confidence,
    engineMode: evaluation.engineMode,
    message:
      'Ownership verification submitted! The finder and platform moderators will review your answers. AI confidence never auto-grants ownership.',
  });
});

router.get('/', requireAuth, (req: AuthRequest, res) => {
  const isAdmin = req.user!.role === 'admin';
  const rows = db
    .prepare(
      `SELECT v.*,
              l.item_name as lost_item_name, l.image_url as lost_image_url,
              f.item_name as found_item_name, f.image_url as found_image_url,
              f.private_identifying_details,
              cu.name as claimant_name, cu.email as claimant_email,
              fu.name as finder_name, fu.email as finder_email,
              m.total_score as match_score
       FROM verification_requests v
       JOIN lost_items l ON l.id = v.lost_item_id
       JOIN found_items f ON f.id = v.found_item_id
       JOIN users cu ON cu.id = v.claimant_user_id
       JOIN users fu ON fu.id = v.finder_user_id
       JOIN ai_matches m ON m.id = v.match_id
       ${isAdmin ? '' : 'WHERE v.claimant_user_id = ? OR v.finder_user_id = ?'}
       ORDER BY v.created_at DESC`
    )
    .all(...(isAdmin ? [] : [req.user!.id, req.user!.id])) as Array<Record<string, unknown>>;

  const formatted = rows.map((r) => {
    const canSeePrivate = isAdmin || r.finder_user_id === req.user!.id;
    const item: Record<string, unknown> = {
      ...r,
      ai_questions: JSON.parse(String(r.ai_questions || '[]')),
      claimant_answers: JSON.parse(String(r.claimant_answers || '[]')),
    };
    if (!canSeePrivate) {
      delete item.private_identifying_details;
      delete item.private_comparison_summary;
    }
    if (r.status !== 'approved' && !isAdmin) {
      delete item.finder_email;
      if (r.claimant_user_id !== req.user!.id) delete item.claimant_email;
    }
    return item;
  });

  res.json({ verifications: formatted });
});

router.post('/:id/review', requireAuth, (req: AuthRequest, res) => {
  const { decision, notes = '' } = req.body ?? {};
  if (!['approved', 'rejected', 'disputed'].includes(decision)) {
    res.status(400).json({ error: 'Decision must be approved, rejected, or disputed.' });
    return;
  }

  const vr = db
    .prepare(
      `SELECT v.*, l.item_name as lost_item_name, f.item_name as found_item_name
       FROM verification_requests v
       JOIN lost_items l ON l.id = v.lost_item_id
       JOIN found_items f ON f.id = v.found_item_id
       WHERE v.id = ?`
    )
    .get(Number(req.params.id)) as
    | {
        id: number;
        match_id: number;
        lost_item_id: number;
        found_item_id: number;
        claimant_user_id: number;
        finder_user_id: number;
        lost_item_name: string;
        found_item_name: string;
      }
    | undefined;

  if (!vr) {
    res.status(404).json({ error: 'Verification request not found.' });
    return;
  }

  const isAuthorized = req.user!.role === 'admin' || req.user!.id === vr.finder_user_id;
  if (!isAuthorized) {
    res.status(403).json({ error: 'Only the item finder or an administrator can review this claim.' });
    return;
  }

  db.prepare(
    `UPDATE verification_requests SET status = ?, reviewer_notes = ?, reviewed_by = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(decision, String(notes).trim(), req.user!.id, vr.id);

  if (decision === 'approved') {
    db.prepare(`UPDATE lost_items SET status = 'recovered', updated_at = datetime('now') WHERE id = ?`).run(
      vr.lost_item_id
    );
    db.prepare(`UPDATE found_items SET status = 'recovered', updated_at = datetime('now') WHERE id = ?`).run(
      vr.found_item_id
    );
    db.prepare(`UPDATE ai_matches SET status = 'verified' WHERE id = ?`).run(vr.match_id);

    db.prepare(
      `INSERT INTO recovery_records (lost_item_id, found_item_id, match_id, verification_id, owner_user_id, finder_user_id, handover_notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      vr.lost_item_id,
      vr.found_item_id,
      vr.match_id,
      vr.id,
      vr.claimant_user_id,
      vr.finder_user_id,
      String(notes).trim() || 'Ownership verified and item marked as Recovered.'
    );

    createNotification(
      vr.claimant_user_id,
      'verification_approved',
      `Ownership Approved & Item Recovered!`,
      `Your ownership claim for "${vr.found_item_name}" was approved. Status is now Recovered!`,
      '/dashboard?tab=verifications'
    );
    createNotification(
      vr.finder_user_id,
      'item_recovered',
      `Item Marked Recovered`,
      `Handover approved for "${vr.found_item_name}". Thank you for helping reunite lost belongings!`,
      '/dashboard'
    );
  } else if (decision === 'rejected') {
    db.prepare(`UPDATE ai_matches SET status = 'pending' WHERE id = ?`).run(vr.match_id);
    createNotification(
      vr.claimant_user_id,
      'verification_rejected',
      `Verification Not Approved`,
      `Your claim for "${vr.found_item_name}" was not approved. ${notes ? `Note: ${notes}` : ''}`,
      '/dashboard?tab=verifications'
    );
  } else {
    createNotification(
      vr.claimant_user_id,
      'system',
      `Claim Flagged for Admin Review`,
      `Verification for "${vr.found_item_name}" has been marked disputed for administrator resolution.`,
      '/dashboard?tab=verifications'
    );
  }

  res.json({ message: `Verification request marked as ${decision}.` });
});

export default router;
