import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';

const dbPath = process.env.DATABASE_PATH || path.join(process.cwd(), 'server', 'data', 'findit.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

// Enable foreign keys and WAL mode for concurrency
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin')),
      phone TEXT DEFAULT '',
      city TEXT DEFAULT '',
      is_suspended INTEGER NOT NULL DEFAULT 0,
      reset_token TEXT,
      reset_expires TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lost_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      item_name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT NOT NULL,
      lost_date TEXT NOT NULL,
      location_name TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      identifying_details TEXT DEFAULT '',
      contact_info TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'matched', 'recovered', 'archived')),
      is_demo INTEGER NOT NULL DEFAULT 0,
      is_flagged INTEGER NOT NULL DEFAULT 0,
      ai_image_tags TEXT DEFAULT '[]',
      ai_color_palette TEXT DEFAULT '[]',
      image_hash TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS found_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      item_name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT NOT NULL,
      found_date TEXT NOT NULL,
      location_name TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      private_identifying_details TEXT NOT NULL DEFAULT '',
      contact_info TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'matched', 'recovered', 'archived')),
      is_demo INTEGER NOT NULL DEFAULT 0,
      is_flagged INTEGER NOT NULL DEFAULT 0,
      ai_image_tags TEXT DEFAULT '[]',
      ai_color_palette TEXT DEFAULT '[]',
      image_hash TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lost_item_id INTEGER NOT NULL REFERENCES lost_items(id) ON DELETE CASCADE,
      found_item_id INTEGER NOT NULL REFERENCES found_items(id) ON DELETE CASCADE,
      image_score REAL NOT NULL,
      description_score REAL NOT NULL,
      location_score REAL NOT NULL,
      date_score REAL NOT NULL,
      total_score REAL NOT NULL,
      tier TEXT NOT NULL CHECK(tier IN ('Excellent Match', 'Possible Match', 'Low Match')),
      engine_mode TEXT NOT NULL CHECK(engine_mode IN ('ai_model', 'fallback_engine')),
      model_name TEXT NOT NULL,
      explanation TEXT NOT NULL,
      agent_traces TEXT NOT NULL DEFAULT '[]',
      weights_used TEXT NOT NULL DEFAULT '{}',
      distance_km REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'verification_requested', 'verified', 'dismissed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(lost_item_id, found_item_id)
    );

    CREATE TABLE IF NOT EXISTS verification_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id INTEGER NOT NULL REFERENCES ai_matches(id) ON DELETE CASCADE,
      lost_item_id INTEGER NOT NULL REFERENCES lost_items(id) ON DELETE CASCADE,
      found_item_id INTEGER NOT NULL REFERENCES found_items(id) ON DELETE CASCADE,
      claimant_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      finder_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      ai_questions TEXT NOT NULL DEFAULT '[]',
      claimant_answers TEXT NOT NULL DEFAULT '[]',
      private_comparison_summary TEXT NOT NULL DEFAULT '',
      ai_verification_confidence REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending_review' CHECK(status IN ('pending_review', 'approved', 'rejected', 'disputed')),
      reviewer_notes TEXT DEFAULT '',
      reviewed_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS recovery_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lost_item_id INTEGER NOT NULL REFERENCES lost_items(id) ON DELETE CASCADE,
      found_item_id INTEGER NOT NULL REFERENCES found_items(id) ON DELETE CASCADE,
      match_id INTEGER REFERENCES ai_matches(id) ON DELETE SET NULL,
      verification_id INTEGER REFERENCES verification_requests(id) ON DELETE SET NULL,
      owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      finder_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      handover_notes TEXT DEFAULT '',
      recovered_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Seed default matching weights if missing
  const existingWeights = db.prepare(`SELECT value FROM platform_settings WHERE key = 'matching_weights'`).get();
  if (!existingWeights) {
    db.prepare(`INSERT INTO platform_settings (key, value) VALUES (?, ?)`).run(
      'matching_weights',
      JSON.stringify({
        image: 0.4,
        description: 0.3,
        location: 0.2,
        date: 0.1,
      })
    );
  }
}

export interface MatchingWeights {
  image: number;
  description: number;
  location: number;
  date: number;
}

export function getMatchingWeights(): MatchingWeights {
  const row = db.prepare(`SELECT value FROM platform_settings WHERE key = 'matching_weights'`).get() as
    | { value: string }
    | undefined;
  if (!row) return { image: 0.4, description: 0.3, location: 0.2, date: 0.1 };
  try {
    const parsed = JSON.parse(row.value) as MatchingWeights;
    const sum = parsed.image + parsed.description + parsed.location + parsed.date;
    if (sum <= 0) return { image: 0.4, description: 0.3, location: 0.2, date: 0.1 };
    return {
      image: parsed.image / sum,
      description: parsed.description / sum,
      location: parsed.location / sum,
      date: parsed.date / sum,
    };
  } catch {
    return { image: 0.4, description: 0.3, location: 0.2, date: 0.1 };
  }
}

export function createNotification(
  userId: number,
  type: string,
  title: string,
  message: string,
  link = ''
): void {
  db.prepare(
    `INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, ?, ?, ?, ?)`
  ).run(userId, type, title, message, link);
}
