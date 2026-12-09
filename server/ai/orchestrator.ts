import { db, createNotification, getMatchingWeights } from '../db.ts';
import {
  AgentTrace,
  EngineMode,
  runDateAnalysisAgent,
  runDescriptionAnalysisAgent,
  runImageRecognitionAgent,
  runLocationIntelligenceAgent,
} from './agents.ts';

export interface LostItemRow {
  id: number;
  user_id: number;
  item_name: string;
  category: string;
  description: string;
  image_url: string;
  lost_date: string;
  location_name: string;
  latitude: number;
  longitude: number;
  identifying_details: string;
  status: string;
  is_demo: number;
}

export interface FoundItemRow {
  id: number;
  user_id: number;
  item_name: string;
  category: string;
  description: string;
  image_url: string;
  found_date: string;
  location_name: string;
  latitude: number;
  longitude: number;
  private_identifying_details: string;
  status: string;
  is_demo: number;
}

export interface MatchExecutionResult {
  matchId: number;
  lostItemId: number;
  foundItemId: number;
  totalScore: number;
  tier: 'Excellent Match' | 'Possible Match' | 'Low Match';
  engineMode: EngineMode;
  modelName: string;
  explanation: string;
  distanceKm: number;
  agentTraces: AgentTrace[];
}

/**
 * Central AI Orchestrator coordinating Agents 1–5 and Agent 7 (Notifications).
 */
export async function evaluateAndStoreMatch(
  lostItem: LostItemRow,
  foundItem: FoundItemRow,
  notifyUsers = true
): Promise<MatchExecutionResult> {
  const weights = getMatchingWeights();

  // Execute Agents 1–4
  const [imageTrace, descTrace] = await Promise.all([
    runImageRecognitionAgent(lostItem.image_url, foundItem.image_url, lostItem.category, foundItem.category),
    runDescriptionAnalysisAgent(lostItem, foundItem),
  ]);

  const { trace: locTrace, distanceKm } = runLocationIntelligenceAgent(lostItem, foundItem);
  const dateTrace = runDateAnalysisAgent(lostItem.lost_date, foundItem.found_date);

  const imageScore = imageTrace.score ?? 0;
  const descScore = descTrace.score ?? 0;
  const locScore = locTrace.score ?? 0;
  const dateScore = dateTrace.score ?? 0;

  // Agent 5: Matching Agent (weighted synthesis)
  const matchingStart = Date.now();
  const totalScore = Math.round(
    imageScore * weights.image +
      descScore * weights.description +
      locScore * weights.location +
      dateScore * weights.date
  );

  const tier: 'Excellent Match' | 'Possible Match' | 'Low Match' =
    totalScore >= 72 ? 'Excellent Match' : totalScore >= 48 ? 'Possible Match' : 'Low Match';

  const usedRealAi = imageTrace.engineMode === 'ai_model' || descTrace.engineMode === 'ai_model';
  const engineMode: EngineMode = usedRealAi ? 'ai_model' : 'fallback_engine';
  const modelName = usedRealAi
    ? `Multimodal AI (${imageTrace.modelName})`
    : 'Fallback Multi-Agent Engine (CV Hash/Histogram + TF-IDF NLP + Haversine + Temporal)';

  const explanation =
    `${tier} (${totalScore}% weighted similarity): Visual similarity ${imageScore}%, description alignment ${descScore}%, ` +
    `location proximity ${locScore}% (${distanceKm} km apart), and timeline relevance ${dateScore}%. ` +
    `Note: This confidence score measures multi-signal similarity, not proof of ownership.`;

  const matchingTrace: AgentTrace = {
    agent: 'Agent 5 – Matching Agent',
    role: 'Weighted Multi-Signal Synthesis & Confidence Tiering',
    score: totalScore,
    engineMode,
    modelName,
    summary: explanation,
    details: { weights, tier },
    durationMs: Date.now() - matchingStart,
  };

  // Agent 7: Notification Agent (only notifies for Possible / Excellent matches)
  const notifyStart = Date.now();
  let notified = false;
  if (notifyUsers && totalScore >= 48 && lostItem.user_id !== foundItem.user_id) {
    createNotification(
      lostItem.user_id,
      'match_found',
      `${tier}: ${foundItem.item_name}`,
      `FindIt AI found a ${totalScore}% match for your lost "${lostItem.item_name}" near ${foundItem.location_name}. Request ownership verification to proceed.`,
      `/matches?highlight=${lostItem.id}-${foundItem.id}`
    );
    createNotification(
      foundItem.user_id,
      'match_found',
      `Potential Owner Match (${totalScore}%)`,
      `A lost report for "${lostItem.item_name}" matched the "${foundItem.item_name}" you found (${distanceKm} km apart).`,
      `/matches?highlight=${lostItem.id}-${foundItem.id}`
    );
    notified = true;
  }

  const notifyTrace: AgentTrace = {
    agent: 'Agent 7 – Notification Agent',
    role: 'Match Alert & Recovery Status Dispatch',
    score: null,
    engineMode: 'fallback_engine',
    modelName: 'Event-Driven Notification Dispatcher',
    summary: notified
      ? `Dispatched match notifications to both reporter and finder (${tier}).`
      : totalScore >= 48
        ? 'Match recorded (same owner/seed suppression).'
        : `Score (${totalScore}%) below notification threshold (48%).`,
    details: { notified, threshold: 48 },
    durationMs: Date.now() - notifyStart,
  };

  const agentTraces = [imageTrace, descTrace, locTrace, dateTrace, matchingTrace, notifyTrace];

  db.prepare(
    `INSERT INTO ai_matches (
      lost_item_id, found_item_id, image_score, description_score, location_score, date_score,
      total_score, tier, engine_mode, model_name, explanation, agent_traces, weights_used, distance_km
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(lost_item_id, found_item_id) DO UPDATE SET
      image_score = excluded.image_score,
      description_score = excluded.description_score,
      location_score = excluded.location_score,
      date_score = excluded.date_score,
      total_score = excluded.total_score,
      tier = excluded.tier,
      engine_mode = excluded.engine_mode,
      model_name = excluded.model_name,
      explanation = excluded.explanation,
      agent_traces = excluded.agent_traces,
      weights_used = excluded.weights_used,
      distance_km = excluded.distance_km`
  ).run(
    lostItem.id,
    foundItem.id,
    imageScore,
    descScore,
    locScore,
    dateScore,
    totalScore,
    tier,
    engineMode,
    modelName,
    explanation,
    JSON.stringify(agentTraces),
    JSON.stringify(weights),
    distanceKm
  );

  const row = db
    .prepare(`SELECT id FROM ai_matches WHERE lost_item_id = ? AND found_item_id = ?`)
    .get(lostItem.id, foundItem.id) as { id: number };

  return {
    matchId: row.id,
    lostItemId: lostItem.id,
    foundItemId: foundItem.id,
    totalScore,
    tier,
    engineMode,
    modelName,
    explanation,
    distanceKm,
    agentTraces,
  };
}

export async function runMatchingForLostItem(lostItemId: number, notifyUsers = true): Promise<MatchExecutionResult[]> {
  const lostItem = db.prepare(`SELECT * FROM lost_items WHERE id = ?`).get(lostItemId) as LostItemRow | undefined;
  if (!lostItem) return [];

  const candidates = db
    .prepare(`SELECT * FROM found_items WHERE status IN ('active', 'matched') AND category = ?`)
    .all(lostItem.category) as unknown as FoundItemRow[];

  const results: MatchExecutionResult[] = [];
  for (const foundItem of candidates) {
    const res = await evaluateAndStoreMatch(lostItem, foundItem, notifyUsers);
    if (res.totalScore >= 40) results.push(res);
  }

  return results.sort((a, b) => b.totalScore - a.totalScore);
}

export async function runMatchingForFoundItem(foundItemId: number, notifyUsers = true): Promise<MatchExecutionResult[]> {
  const foundItem = db.prepare(`SELECT * FROM found_items WHERE id = ?`).get(foundItemId) as FoundItemRow | undefined;
  if (!foundItem) return [];

  const candidates = db
    .prepare(`SELECT * FROM lost_items WHERE status IN ('active', 'matched') AND category = ?`)
    .all(foundItem.category) as unknown as LostItemRow[];

  const results: MatchExecutionResult[] = [];
  for (const lostItem of candidates) {
    const res = await evaluateAndStoreMatch(lostItem, foundItem, notifyUsers);
    if (res.totalScore >= 40) results.push(res);
  }

  return results.sort((a, b) => b.totalScore - a.totalScore);
}

export function cleanupCrossCategoryMatches(): void {
  db.exec(`
    DELETE FROM ai_matches
    WHERE id IN (
      SELECT m.id
      FROM ai_matches m
      JOIN lost_items l ON l.id = m.lost_item_id
      JOIN found_items f ON f.id = m.found_item_id
      WHERE l.category != f.category
    );
  `);
}

export async function rerunAllMatches(): Promise<number> {
  cleanupCrossCategoryMatches();
  const lostItems = db.prepare(`SELECT * FROM lost_items WHERE status != 'recovered'`).all() as unknown as LostItemRow[];
  const foundItems = db.prepare(`SELECT * FROM found_items WHERE status != 'recovered'`).all() as unknown as FoundItemRow[];
  let count = 0;
  for (const lost of lostItems) {
    for (const found of foundItems) {
      if (lost.category === found.category) {
        await evaluateAndStoreMatch(lost, found, false);
        count++;
      }
    }
  }
  return count;
}
