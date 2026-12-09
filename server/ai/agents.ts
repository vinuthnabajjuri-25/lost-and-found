import fs from 'node:fs';
import path from 'node:path';
import { Jimp } from 'jimp';

export type EngineMode = 'ai_model' | 'fallback_engine';

export interface ImageAnalysisResult {
  dHash: string;
  histogram: number[];
  palette: string[];
  tags: string[];
  aspectRatio: number;
  brightness: number;
  engineMode: EngineMode;
  modelName: string;
}

export interface AgentTrace {
  agent: string;
  role: string;
  score: number | null;
  engineMode: EngineMode;
  modelName: string;
  summary: string;
  details: Record<string, unknown>;
  durationMs: number;
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'is', 'was', 'are', 'were', 'it', 'its', 'this', 'that', 'my', 'i',
  'lost', 'found', 'item', 'near', 'around', 'very', 'has', 'have', 'had', 'some',
]);

const SYNONYM_GROUPS: string[][] = [
  ['phone', 'smartphone', 'mobile', 'iphone', 'android', 'cellphone', 'galaxy', 'pixel'],
  ['wallet', 'billfold', 'cardholder', 'purse', 'leather'],
  ['backpack', 'bag', 'rucksack', 'knapsack', 'satchel', 'daypack'],
  ['watch', 'wristwatch', 'timepiece', 'smartwatch', 'chronograph'],
  ['laptop', 'notebook', 'macbook', 'ultrabook', 'computer'],
  ['keys', 'keychain', 'keyfob', 'fob', 'keyring'],
  ['jewellery', 'jewelry', 'ring', 'necklace', 'bracelet', 'earring'],
  ['navy', 'darkblue', 'blue', 'cobalt', 'indigo'],
  ['black', 'charcoal', 'dark', 'ebony', 'onyx'],
  ['silver', 'titanium', 'steel', 'metallic', 'grey', 'gray', 'chrome'],
  ['brown', 'tan', 'camel', 'cognac', 'chestnut'],
];

const SYNONYM_MAP = new Map<string, string>();
for (const group of SYNONYM_GROUPS) {
  const canonical = group[0];
  for (const word of group) {
    SYNONYM_MAP.set(word, canonical);
  }
}

export function resolveImageFilePath(imageUrl: string): string | null {
  if (!imageUrl) return null;
  const clean = imageUrl.split('?')[0];
  if (clean.startsWith('/uploads/')) {
    const p = path.join(process.cwd(), 'server', clean.replace(/^\//, ''));
    return fs.existsSync(p) ? p : null;
  }
  if (clean.startsWith('/demo-images/')) {
    const p = path.join(process.cwd(), 'public', clean.replace(/^\//, ''));
    return fs.existsSync(p) ? p : null;
  }
  const abs = path.isAbsolute(clean) ? clean : path.join(process.cwd(), clean);
  return fs.existsSync(abs) ? abs : null;
}

function classifyRgbColor(r: number, g: number, b: number): string {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const lum = (r + g + b) / 3;

  if (lum < 48 && delta < 32) return 'black';
  if (lum > 215 && delta < 28) return 'white';
  if (delta < 25) return lum < 125 ? 'charcoal' : 'silver';

  if (b > r + 25 && b >= g) return lum < 95 ? 'navy' : 'blue';
  if (r > g + 30 && r > b + 30) return lum < 110 ? 'burgundy' : 'red';
  if (r > b + 35 && g > b + 12 && r > g) return lum < 130 ? 'brown' : 'gold';
  if (g > r + 20 && g > b + 20) return 'green';
  return 'neutral';
}

export function hasGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 10 && !key.includes('your_'));
}

async function callGeminiText(prompt: string): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 512 },
        }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
  } catch {
    return null;
  }
}

async function callGeminiVision(prompt: string, imagePaths: string[]): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  try {
    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    for (const imgPath of imagePaths) {
      if (!fs.existsSync(imgPath)) continue;
      const ext = path.extname(imgPath).toLowerCase();
      const mimeType = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
      const data = fs.readFileSync(imgPath).toString('base64');
      parts.push({ inline_data: { mime_type: mimeType, data } });
    }
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { temperature: 0.15, maxOutputTokens: 512 },
        }),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return json.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
  } catch {
    return null;
  }
}

function parseJsonFromLlm<T>(raw: string | null): T | null {
  if (!raw) return null;
  const cleaned = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]) as T;
  } catch {
    return null;
  }
}

// =========================================================================
// AGENT 1: Image Recognition Agent
// =========================================================================
export async function analyzeImageSignature(imageUrl: string, categoryHint = ''): Promise<ImageAnalysisResult> {
  const resolved = resolveImageFilePath(imageUrl);
  const defaultResult: ImageAnalysisResult = {
    dHash: '0'.repeat(64),
    histogram: new Array(27).fill(1 / 27),
    palette: ['neutral'],
    tags: categoryHint ? [categoryHint.toLowerCase()] : ['object'],
    aspectRatio: 1,
    brightness: 128,
    engineMode: 'fallback_engine',
    modelName: 'Local CV Fallback (dHash + RGB Histogram)',
  };

  if (!resolved) return defaultResult;

  try {
    const img = await Jimp.read(resolved);
    const width = img.width || 1;
    const height = img.height || 1;
    const aspectRatio = Number((width / height).toFixed(2));

    // 1. Compute 9x8 grayscale for 64-bit dHash
    const small = img.clone().resize({ w: 9, h: 8 }).greyscale();
    let dHash = '';
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const left = small.getPixelColor(x, y) & 0xff;
        const right = small.getPixelColor(x + 1, y) & 0xff;
        dHash += left > right ? '1' : '0';
      }
    }

    // 2. Sample center-weighted 32x32 image for RGB 3x3x3 histogram & dominant colors
    const sample = img.clone().resize({ w: 32, h: 32 });
    const bins = new Array(27).fill(0);
    const colorCounts = new Map<string, number>();
    let totalLum = 0;
    let totalWeight = 0;

    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const hex = sample.getPixelColor(x, y);
        const r = (hex >>> 24) & 0xff;
        const g = (hex >>> 16) & 0xff;
        const b = (hex >>> 8) & 0xff;

        // Emphasize center region where the lost/found object typically sits
        const dx = (x - 15.5) / 16;
        const dy = (y - 15.5) / 16;
        const weight = dx * dx + dy * dy < 0.45 ? 2.2 : 0.8;

        const rBin = Math.min(2, Math.floor(r / 86));
        const gBin = Math.min(2, Math.floor(g / 86));
        const bBin = Math.min(2, Math.floor(b / 86));
        bins[rBin * 9 + gBin * 3 + bBin] += weight;

        const colorName = classifyRgbColor(r, g, b);
        colorCounts.set(colorName, (colorCounts.get(colorName) || 0) + weight);
        totalLum += ((r + g + b) / 3) * weight;
        totalWeight += weight;
      }
    }

    const histSum = bins.reduce((a, b) => a + b, 0) || 1;
    const histogram = bins.map((v) => Number((v / histSum).toFixed(4)));
    const palette = [...colorCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name]) => name);

    const tags = new Set<string>([...palette]);
    if (categoryHint) tags.add(categoryHint.toLowerCase());

    let engineMode: EngineMode = 'fallback_engine';
    let modelName = 'Local CV Fallback (dHash + Center-Weighted RGB Histogram)';

    if (hasGeminiKey()) {
      const geminiRaw = await callGeminiVision(
        `Analyze this lost/found item photograph. Return ONLY JSON: {"tags":["object","material","color"],"palette":["color1","color2"]}`,
        [resolved]
      );
      const parsed = parseJsonFromLlm<{ tags?: string[]; palette?: string[] }>(geminiRaw);
      if (parsed?.tags?.length) {
        parsed.tags.forEach((t) => tags.add(String(t).toLowerCase()));
        if (parsed.palette?.length) {
          palette.splice(0, palette.length, ...parsed.palette.slice(0, 3).map((c) => c.toLowerCase()));
        }
        engineMode = 'ai_model';
        modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
      }
    }

    return {
      dHash,
      histogram,
      palette,
      tags: [...tags].slice(0, 8),
      aspectRatio,
      brightness: Math.round(totalLum / (totalWeight || 1)),
      engineMode,
      modelName,
    };
  } catch {
    return defaultResult;
  }
}

export async function runImageRecognitionAgent(
  lostImageUrl: string,
  foundImageUrl: string,
  lostCategory: string,
  foundCategory: string
): Promise<AgentTrace> {
  const start = Date.now();
  const [sigA, sigB] = await Promise.all([
    analyzeImageSignature(lostImageUrl, lostCategory),
    analyzeImageSignature(foundImageUrl, foundCategory),
  ]);

  const pathA = resolveImageFilePath(lostImageUrl);
  const pathB = resolveImageFilePath(foundImageUrl);

  // Fallback mathematical CV comparison
  let hamming = 0;
  const len = Math.min(sigA.dHash.length, sigB.dHash.length);
  for (let i = 0; i < len; i++) {
    if (sigA.dHash[i] !== sigB.dHash[i]) hamming++;
  }
  const dHashSim = len > 0 ? Math.max(0, 1 - hamming / len) : 0.5;

  // Cosine similarity on 27-bin center-weighted RGB histograms
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < 27; i++) {
    dot += sigA.histogram[i] * sigB.histogram[i];
    normA += sigA.histogram[i] ** 2;
    normB += sigB.histogram[i] ** 2;
  }
  const histSim = normA > 0 && normB > 0 ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0.5;

  // Dominant color palette overlap
  const setA = new Set(sigA.palette);
  const setB = new Set(sigB.palette);
  const overlap = [...setA].filter((c) => setB.has(c)).length;
  const union = new Set([...setA, ...setB]).size || 1;
  const paletteSim = overlap / union;

  // Category alignment prior for visual object family
  const sameCategory = lostCategory.toLowerCase() === foundCategory.toLowerCase();
  const categoryFactor = sameCategory ? 0.92 : 0.25;

  let score = Math.round(
    (histSim * 0.38 + dHashSim * 0.27 + paletteSim * 0.15 + categoryFactor * 0.20) * 100
  );
  score = Math.max(5, Math.min(98, score));

  let engineMode: EngineMode = 'fallback_engine';
  let modelName = 'Local CV Fallback (dHash + RGB Histogram + Palette)';
  let summary = `Compared visual signatures (${sigA.palette.join('/')} vs ${sigB.palette.join('/')}). Color histogram similarity ${(histSim * 100).toFixed(0)}%, structural dHash ${(dHashSim * 100).toFixed(0)}%.`;

  if (hasGeminiKey() && pathA && pathB) {
    const geminiRaw = await callGeminiVision(
      `Compare these two images (first: lost ${lostCategory}, second: found ${foundCategory}) for visual object similarity despite different lighting, backgrounds, or angles. Return ONLY JSON: {"similarity_percent": 0-100, "reason": "short 1 sentence explanation"}`,
      [pathA, pathB]
    );
    const parsed = parseJsonFromLlm<{ similarity_percent?: number; reason?: string }>(geminiRaw);
    if (typeof parsed?.similarity_percent === 'number') {
      score = Math.max(0, Math.min(100, Math.round(parsed.similarity_percent)));
      engineMode = 'ai_model';
      modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
      summary = parsed.reason || summary;
    }
  }

  return {
    agent: 'Agent 1 – Image Recognition Agent',
    role: 'Visual Similarity & Color Signature Analysis',
    score,
    engineMode,
    modelName,
    summary,
    details: {
      lostPalette: sigA.palette,
      foundPalette: sigB.palette,
      histogramSimilarity: Number((histSim * 100).toFixed(1)),
      structuralHashSimilarity: Number((dHashSim * 100).toFixed(1)),
      sameCategory,
    },
    durationMs: Date.now() - start,
  };
}

// =========================================================================
// AGENT 2: Description Analysis Agent
// =========================================================================
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w))
    .map((w) => SYNONYM_MAP.get(w) || w);
}

export async function runDescriptionAnalysisAgent(
  lostItem: { item_name: string; category: string; description: string; identifying_details?: string },
  foundItem: { item_name: string; category: string; description: string }
): Promise<AgentTrace> {
  const start = Date.now();
  const textA = `${lostItem.item_name} ${lostItem.category} ${lostItem.description} ${lostItem.identifying_details || ''}`;
  const textB = `${foundItem.item_name} ${foundItem.category} ${foundItem.description}`;

  const tokensA = tokenize(textA);
  const tokensB = tokenize(textB);
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);

  const shared = [...setA].filter((t) => setB.has(t));
  const unionSize = new Set([...setA, ...setB]).size || 1;
  const jaccard = shared.length / unionSize;

  // Term frequency cosine similarity
  const tfA = new Map<string, number>();
  const tfB = new Map<string, number>();
  tokensA.forEach((t) => tfA.set(t, (tfA.get(t) || 0) + 1));
  tokensB.forEach((t) => tfB.set(t, (tfB.get(t) || 0) + 1));

  let dot = 0;
  let normA = 0;
  let normB = 0;
  const vocab = new Set([...tfA.keys(), ...tfB.keys()]);
  for (const word of vocab) {
    const a = tfA.get(word) || 0;
    const b = tfB.get(word) || 0;
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }
  const cosine = normA > 0 && normB > 0 ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;
  const categoryMatch = lostItem.category.toLowerCase() === foundItem.category.toLowerCase() ? 1 : 0.15;

  let score = Math.round((cosine * 0.55 + jaccard * 0.25 + categoryMatch * 0.20) * 100);
  score = Math.max(4, Math.min(98, score));

  let engineMode: EngineMode = 'fallback_engine';
  let modelName = 'Local NLP Fallback (Cosine TF + Synonym Graph)';
  let summary = shared.length
    ? `Matched semantic concepts: ${shared.slice(0, 6).join(', ')}.`
    : `Low lexical overlap between "${lostItem.item_name}" and "${foundItem.item_name}".`;

  if (hasGeminiKey()) {
    const geminiRaw = await callGeminiText(
      `Compare these two lost/found item reports semantically.\nLost: ${lostItem.item_name} (${lostItem.category}) - ${lostItem.description}\nFound: ${foundItem.item_name} (${foundItem.category}) - ${foundItem.description}\nReturn ONLY JSON: {"similarity_percent": 0-100, "matched_traits": ["trait1","trait2"], "reason": "1 sentence"}`
    );
    const parsed = parseJsonFromLlm<{ similarity_percent?: number; reason?: string; matched_traits?: string[] }>(geminiRaw);
    if (typeof parsed?.similarity_percent === 'number') {
      score = Math.max(0, Math.min(100, Math.round(parsed.similarity_percent)));
      engineMode = 'ai_model';
      modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
      summary = parsed.reason || summary;
    }
  }

  return {
    agent: 'Agent 2 – Description Analysis Agent',
    role: 'NLP & Semantic Attribute Comparison',
    score,
    engineMode,
    modelName,
    summary,
    details: {
      sharedConcepts: shared.slice(0, 10),
      cosineSimilarity: Number((cosine * 100).toFixed(1)),
      categoryMatch: lostItem.category === foundItem.category,
    },
    durationMs: Date.now() - start,
  };
}

// =========================================================================
// AGENT 3: Location Intelligence Agent
// =========================================================================
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function runLocationIntelligenceAgent(
  lostLoc: { location_name: string; latitude: number; longitude: number },
  foundLoc: { location_name: string; latitude: number; longitude: number }
): { trace: AgentTrace; distanceKm: number } {
  const start = Date.now();
  const distanceKm = Number(
    haversineKm(lostLoc.latitude, lostLoc.longitude, foundLoc.latitude, foundLoc.longitude).toFixed(2)
  );

  // Smooth exponential decay: 0 km -> 100%, 2 km -> ~88%, 5 km -> ~72%, 15 km -> ~37%, 40+ km -> ~10%
  let score = Math.round(100 * Math.exp(-distanceKm / 14));
  const locTokensA = new Set(tokenize(lostLoc.location_name));
  const locTokensB = new Set(tokenize(foundLoc.location_name));
  const nameOverlap = [...locTokensA].filter((t) => locTokensB.has(t)).length;
  if (nameOverlap > 0) score = Math.min(99, score + 8);
  score = Math.max(5, Math.min(99, score));

  const proximityLabel =
    distanceKm <= 1.5 ? 'Very close proximity' : distanceKm <= 5 ? 'Nearby neighborhood' : distanceKm <= 15 ? 'Same metro area' : 'Distant locations';

  return {
    distanceKm,
    trace: {
      agent: 'Agent 3 – Location Intelligence Agent',
      role: 'Geospatial Haversine Proximity Analysis',
      score,
      engineMode: 'fallback_engine',
      modelName: 'Geospatial Haversine Engine',
      summary: `${proximityLabel}: ${distanceKm} km between "${lostLoc.location_name}" and "${foundLoc.location_name}".`,
      details: {
        distanceKm,
        lostLocation: lostLoc.location_name,
        foundLocation: foundLoc.location_name,
        proximityLabel,
      },
      durationMs: Date.now() - start,
    },
  };
}

// =========================================================================
// AGENT 4: Date Analysis Agent
// =========================================================================
export function runDateAnalysisAgent(lostDateStr: string, foundDateStr: string): AgentTrace {
  const start = Date.now();
  const lostMs = new Date(lostDateStr).getTime();
  const foundMs = new Date(foundDateStr).getTime();

  let score = 50;
  let summary = 'Unable to parse dates accurately.';
  let diffDays = 0;

  if (!Number.isNaN(lostMs) && !Number.isNaN(foundMs)) {
    diffDays = Math.round((foundMs - lostMs) / (1000 * 60 * 60 * 24));
    if (diffDays >= 0) {
      // Found on or after lost date (expected timeline)
      if (diffDays <= 1) score = 98;
      else if (diffDays <= 3) score = 90;
      else if (diffDays <= 7) score = 78;
      else if (diffDays <= 14) score = 62;
      else if (diffDays <= 30) score = 42;
      else score = 20;
      summary = `Found ${diffDays} day(s) after reported loss (${lostDateStr} → ${foundDateStr}).`;
    } else {
      // Found before lost date — less likely unless minor date error
      const absDays = Math.abs(diffDays);
      score = absDays <= 1 ? 65 : absDays <= 3 ? 35 : 10;
      summary = `Found date is ${absDays} day(s) earlier than reported lost date (lower temporal plausibility).`;
    }
  }

  return {
    agent: 'Agent 4 – Date Analysis Agent',
    role: 'Temporal Causality & Timeline Relevance',
    score,
    engineMode: 'fallback_engine',
    modelName: 'Temporal Causality Analyzer',
    summary,
    details: { lostDate: lostDateStr, foundDate: foundDateStr, deltaDays: diffDays },
    durationMs: Date.now() - start,
  };
}

// =========================================================================
// AGENT 6: Ownership Verification Agent
// =========================================================================
export async function generateVerificationQuestions(
  category: string,
  itemName: string,
  publicDescription: string,
  privateFinderDetails: string
): Promise<{ questions: string[]; engineMode: EngineMode; modelName: string }> {
  if (hasGeminiKey() && privateFinderDetails.trim()) {
    const geminiRaw = await callGeminiText(
      `You are an Ownership Verification Agent for a Lost & Found platform.
Item: ${itemName} (${category})
Public description: ${publicDescription}
Private finder-only details (DO NOT REVEAL OR HINT AT THESE): ${privateFinderDetails}

Generate exactly 3 concise, specific questions to ask a claimant so the finder can verify true ownership without exposing any private details.
Return ONLY JSON: {"questions": ["q1", "q2", "q3"]}`
    );
    const parsed = parseJsonFromLlm<{ questions?: string[] }>(geminiRaw);
    if (parsed?.questions?.length) {
      return {
        questions: parsed.questions.slice(0, 3),
        engineMode: 'ai_model',
        modelName: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
      };
    }
  }

  const categoryPrompts: Record<string, string[]> = {
    Wallets: [
      'List at least two specific cards, IDs, or personal items inside the wallet.',
      'What brand logo, stitching color, or interior pocket wear is present?',
      'Approximately how much cash or what unique receipt/note was tucked inside?',
    ],
    'Mobile Phones': [
      'What is the lock screen wallpaper or device name/carrier shown when woken?',
      'Describe any unique scratches, case markings, or stickers/cards behind the case.',
      'Provide the last 4 digits of the IMEI/serial or exact storage capacity & color.',
    ],
    Bags: [
      'List 2–3 specific items stored inside the main or front zippered compartments.',
      'Are there any keychains, patches, stains, or inner lining details?',
      'What brand tag, laptop sleeve size, or personal label is inside?',
    ],
    Watches: [
      'Is there any engraving, serial number, or scratch on the case back or clasp?',
      'Describe the dial markers, sub-dials, or exact strap link adjustment/wear.',
      'What time/date setting or clasp defect was present when lost?',
    ],
  };

  const questions = categoryPrompts[category] || [
    `Describe any unique scratches, engravings, stickers, or wear marks on this ${itemName}.`,
    'What specific accessories, contents, or packaging accompanied the item?',
    'Share one private detail about where or how it was customized that only the owner knows.',
  ];

  return {
    questions,
    engineMode: 'fallback_engine',
    modelName: 'Verification Question Template Engine',
  };
}

export async function evaluateVerificationAnswers(
  questions: string[],
  answers: string[],
  privateFinderDetails: string
): Promise<{ confidence: number; summary: string; engineMode: EngineMode; modelName: string }> {
  const combinedAnswers = answers.join(' ').trim();
  if (!privateFinderDetails.trim()) {
    return {
      confidence: 50,
      summary: 'Finder did not enter private notes; manual review by finder/admin is required.',
      engineMode: 'fallback_engine',
      modelName: 'Local Verification Comparator',
    };
  }

  if (hasGeminiKey()) {
    const qaPairs = questions.map((q, i) => `Q${i + 1}: ${q}\nA${i + 1}: ${answers[i] || ''}`).join('\n');
    const geminiRaw = await callGeminiText(
      `Compare the claimant's answers against the finder's private notes. Never auto-approve; provide an advisory alignment score (0-100) and brief reasoning.\nPrivate Finder Notes: ${privateFinderDetails}\n\nClaimant Responses:\n${qaPairs}\n\nReturn ONLY JSON: {"confidence": 0-100, "summary": "concise comparison for reviewer"}`
    );
    const parsed = parseJsonFromLlm<{ confidence?: number; summary?: string }>(geminiRaw);
    if (typeof parsed?.confidence === 'number') {
      return {
        confidence: Math.max(0, Math.min(100, Math.round(parsed.confidence))),
        summary: parsed.summary || 'Advisory comparison complete.',
        engineMode: 'ai_model',
        modelName: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
      };
    }
  }

  const privateTokens = new Set(tokenize(privateFinderDetails));
  const answerTokens = new Set(tokenize(combinedAnswers));
  const hits = [...privateTokens].filter((t) => answerTokens.has(t));
  const ratio = privateTokens.size > 0 ? hits.length / Math.min(privateTokens.size, 6) : 0;
  const confidence = Math.max(15, Math.min(95, Math.round(ratio * 85 + (combinedAnswers.length > 25 ? 12 : 0))));

  return {
    confidence,
    summary: hits.length
      ? `Claimant mentioned ${hits.length} matching private detail keyword(s) (${hits.slice(0, 5).join(', ')}). Awaiting human finder/admin approval.`
      : 'No direct keyword overlap with finder private notes; finder should carefully inspect claimant answers.',
    engineMode: 'fallback_engine',
    modelName: 'Local Verification Keyword Comparator',
  };
}
