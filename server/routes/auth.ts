import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db } from '../db.ts';
import { AuthRequest, requireAuth, signToken } from '../middleware/auth.ts';

const router = Router();

router.post('/register', (req, res) => {
  const { name, email, password, phone = '', city = '' } = req.body ?? {};
  if (!name?.trim() || !email?.trim() || !password || String(password).length < 6) {
    res.status(400).json({ error: 'Name, valid email, and password (6+ characters) are required.' });
    return;
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const hash = bcrypt.hashSync(String(password), 10);
  const id = Number(
    db
      .prepare(`INSERT INTO users (name, email, password_hash, role, phone, city) VALUES (?, ?, ?, 'user', ?, ?)`)
      .run(String(name).trim(), normalizedEmail, hash, String(phone).trim(), String(city).trim()).lastInsertRowid
  );

  const user = { id, name: String(name).trim(), email: normalizedEmail, role: 'user' as const, phone, city };
  const token = signToken(user);
  res.status(201).json({ token, user });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email?.trim() || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const row = db
    .prepare(`SELECT id, name, email, password_hash, role, phone, city, is_suspended FROM users WHERE email = ?`)
    .get(normalizedEmail) as
    | {
        id: number;
        name: string;
        email: string;
        password_hash: string;
        role: 'user' | 'admin';
        phone: string;
        city: string;
        is_suspended: number;
      }
    | undefined;

  if (!row || !bcrypt.compareSync(String(password), row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (row.is_suspended) {
    res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    return;
  }

  const token = signToken(row);
  res.json({
    token,
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      phone: row.phone,
      city: row.city,
    },
  });
});

router.post('/forgot-password', (req, res) => {
  const { email } = req.body ?? {};
  if (!email?.trim()) {
    res.status(400).json({ error: 'Please provide your registered email.' });
    return;
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = db.prepare(`SELECT id FROM users WHERE email = ?`).get(normalizedEmail) as { id: number } | undefined;

  if (!user) {
    res.json({
      message: 'If an account exists for that email, a password reset token has been generated.',
    });
    return;
  }

  const resetToken = crypto.randomBytes(16).toString('hex');
  const expires = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  db.prepare(`UPDATE users SET reset_token = ?, reset_expires = ? WHERE id = ?`).run(resetToken, expires, user.id);

  res.json({
    message: 'Password reset token generated (valid for 30 minutes).',
    demoResetToken: resetToken,
  });
});

router.post('/reset-password', (req, res) => {
  const { token, newPassword } = req.body ?? {};
  if (!token?.trim() || !newPassword || String(newPassword).length < 6) {
    res.status(400).json({ error: 'Valid reset token and new password (6+ characters) are required.' });
    return;
  }
  const user = db
    .prepare(`SELECT id, reset_expires FROM users WHERE reset_token = ?`)
    .get(String(token).trim()) as { id: number; reset_expires: string } | undefined;

  if (!user || new Date(user.reset_expires).getTime() < Date.now()) {
    res.status(400).json({ error: 'Reset token is invalid or expired.' });
    return;
  }

  const hash = bcrypt.hashSync(String(newPassword), 10);
  db.prepare(`UPDATE users SET password_hash = ?, reset_token = NULL, reset_expires = NULL WHERE id = ?`).run(
    hash,
    user.id
  );
  res.json({ message: 'Password updated successfully. You may now sign in.' });
});

router.get('/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

router.put('/profile', requireAuth, (req: AuthRequest, res) => {
  const { name, phone, city, newPassword } = req.body ?? {};
  const userId = req.user!.id;

  if (!name?.trim()) {
    res.status(400).json({ error: 'Display name cannot be empty.' });
    return;
  }

  db.prepare(`UPDATE users SET name = ?, phone = ?, city = ? WHERE id = ?`).run(
    String(name).trim(),
    String(phone ?? '').trim(),
    String(city ?? '').trim(),
    userId
  );

  if (newPassword && String(newPassword).length >= 6) {
    const hash = bcrypt.hashSync(String(newPassword), 10);
    db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(hash, userId);
  }

  const updated = db
    .prepare(`SELECT id, name, email, role, phone, city FROM users WHERE id = ?`)
    .get(userId);
  res.json({ user: updated, message: 'Profile updated successfully.' });
});

export default router;
