import { Router } from 'express';
import { db } from '../db.ts';
import { AuthRequest, optionalAuth } from '../middleware/auth.ts';
import { hasGeminiKey } from '../ai/agents.ts';

const router = Router();

router.post('/', optionalAuth, async (req: AuthRequest, res) => {
  const message = String(req.body?.message || '').trim();
  if (!message) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }

  const lower = message.toLowerCase();

  // Gather live DB context for factual grounded responses
  const lostItems = db
    .prepare(`SELECT id, item_name, category, location_name, lost_date, status FROM lost_items ORDER BY created_at DESC LIMIT 20`)
    .all() as Array<Record<string, unknown>>;
  const foundItems = db
    .prepare(`SELECT id, item_name, category, location_name, found_date, status FROM found_items ORDER BY created_at DESC LIMIT 20`)
    .all() as Array<Record<string, unknown>>;
  const topMatches = db
    .prepare(
      `SELECT m.id, m.total_score, m.tier, l.item_name as lost_name, f.item_name as found_name
       FROM ai_matches m
       JOIN lost_items l ON l.id = m.lost_item_id
       JOIN found_items f ON f.id = m.found_item_id
       ORDER BY m.total_score DESC LIMIT 5`
    )
    .all() as Array<Record<string, unknown>>;

  let userReportSummary = '';
  if (req.user) {
    const myLost = db.prepare(`SELECT item_name, status FROM lost_items WHERE user_id = ?`).all(req.user.id) as Array<{
      item_name: string;
      status: string;
    }>;
    const myFound = db.prepare(`SELECT item_name, status FROM found_items WHERE user_id = ?`).all(req.user.id) as Array<{
      item_name: string;
      status: string;
    }>;
    userReportSummary = `Signed-in user ${req.user.name} has ${myLost.length} lost report(s) [${myLost
      .map((i) => `${i.item_name}: ${i.status}`)
      .join(', ')}] and ${myFound.length} found report(s) [${myFound
      .map((i) => `${i.item_name}: ${i.status}`)
      .join(', ')}].`;
  }

  // Try real Gemini assistant if key is configured
  if (hasGeminiKey()) {
    const key = process.env.GEMINI_API_KEY!.trim();
    const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    try {
      const contextPrompt = `You are FindIt AI Assistant, a helpful Lost & Found detective chatbot.
Live database summary:
- Lost items (${lostItems.length}): ${lostItems.map((i) => `${i.item_name} (${i.category}, ${i.location_name}, ${i.status})`).join('; ')}
- Found items (${foundItems.length}): ${foundItems.map((i) => `${i.item_name} (${i.category}, ${i.location_name}, ${i.status})`).join('; ')}
- Top AI matches: ${topMatches.map((m) => `${m.lost_name} <-> ${m.found_name} (${m.total_score}% ${m.tier})`).join('; ')}
${userReportSummary}

User asked: "${message}"
Reply concisely (2-4 sentences). Never invent items not in the database, never reveal private finder details, and explain that AI confidence indicates similarity rather than proof of ownership.`;

      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: contextPrompt }] }] }),
        }
      );
      if (r.ok) {
        const json = (await r.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
        const reply = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (reply) {
          res.json({
            reply,
            engineMode: 'ai_model',
            suggestedLinks: buildSuggestedLinks(lower),
          });
          return;
        }
      }
    } catch {
      // Fall through to deterministic assistant
    }
  }

  // Deterministic live-DB assistant (Fallback Engine)
  let reply = '';
  const suggestedLinks = buildSuggestedLinks(lower);

  if (lower.includes('report lost') || lower.includes('i lost') || lower.includes('missing')) {
    reply =
      'I can help you file a Lost Item report right away. Upload a photo (if available), select the category, mark the approximate location on the map, and our 7-agent AI orchestrator will immediately scan all found reports for matches.';
  } else if (lower.includes('report found') || lower.includes('i found') || lower.includes('picked up')) {
    reply =
      'Thank you for helping return a found item! Use the Report Found page to upload a photo and enter private identifying details (like card names or hidden marks)—those stay strictly hidden from the public so only the true owner can verify ownership.';
  } else if (lower.includes('status') || lower.includes('my report') || lower.includes('dashboard')) {
    if (req.user) {
      reply = userReportSummary || 'You have no submitted reports yet. Head to Report Lost or Report Found to file one!';
    } else {
      reply = 'Please sign in first so I can check your personal lost/found reports, verification claims, and unread notifications.';
    }
  } else if (lower.includes('match') || lower.includes('score') || lower.includes('confidence')) {
    const top = topMatches[0];
    reply = top
      ? `Our AI Matching Engine scores pairs using Image (40%), Description (30%), Location (20%), and Date (10%). Right now, the top match is "${top.lost_name}" ↔ "${top.found_name}" at ${top.total_score}% (${top.tier}). Remember: a score shows similarity, not proof of ownership!`
      : 'Our AI Matching Engine combines visual, text, geospatial, and temporal agents. Visit AI Matches to inspect detailed agent breakdowns.';
  } else if (lower.includes('verify') || lower.includes('recover') || lower.includes('ownership') || lower.includes('how')) {
    reply =
      'Recovery follows 4 secure steps: (1) Find a potential match on AI Matches, (2) Click "Request Verification" to answer 3 private questions from Agent 6, (3) Wait for the finder or admin to review your answers against private notes, (4) Once approved, the item status updates to Recovered!';
  } else {
    // Search database items matching query words
    const words = lower.split(/\s+/).filter((w) => w.length > 2);
    const matchingFound = foundItems.filter((item) => {
      const hay = `${item.item_name} ${item.category} ${item.location_name}`.toLowerCase();
      return words.some((w) => hay.includes(w));
    });
    const matchingLost = lostItems.filter((item) => {
      const hay = `${item.item_name} ${item.category} ${item.location_name}`.toLowerCase();
      return words.some((w) => hay.includes(w));
    });

    if (matchingFound.length > 0 || matchingLost.length > 0) {
      const foundList = matchingFound.slice(0, 3).map((i) => `• Found: ${i.item_name} (${i.location_name})`);
      const lostList = matchingLost.slice(0, 3).map((i) => `• Lost: ${i.item_name} (${i.location_name})`);
      reply = `I searched our live database and found:\n${[...foundList, ...lostList].join('\n')}\nClick Browse Items or AI Matches to inspect them.`;
    } else {
      reply =
        'Hi! I am FindIt AI Detective. Ask me to search for an item (e.g., "wallet", "backpack", "phone", "watch"), check your report status, explain AI confidence scores, or guide you through reporting & ownership verification.';
    }
  }

  res.json({
    reply,
    engineMode: 'fallback_engine',
    suggestedLinks,
  });
});

function buildSuggestedLinks(lower: string): Array<{ label: string; to: string }> {
  const links: Array<{ label: string; to: string }> = [];
  if (lower.includes('lost')) links.push({ label: 'Report Lost Item', to: '/report-lost' });
  if (lower.includes('found')) links.push({ label: 'Report Found Item', to: '/report-found' });
  if (lower.includes('match') || lower.includes('score')) links.push({ label: 'View AI Matches', to: '/matches' });
  if (lower.includes('status') || lower.includes('dashboard') || lower.includes('verify')) {
    links.push({ label: 'Open Dashboard', to: '/dashboard' });
  }
  if (links.length === 0) {
    links.push({ label: 'Browse Items', to: '/browse' }, { label: 'AI Matches', to: '/matches' });
  }
  return links.slice(0, 3);
}

export default router;
