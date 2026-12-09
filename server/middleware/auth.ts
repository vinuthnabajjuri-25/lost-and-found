import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../db.ts';

const JWT_SECRET = process.env.JWT_SECRET || 'findit-ai-hackathon-super-secret-jwt-key-change-in-production';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
  city: string;
  phone: string;
  is_suspended: number;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

export function signToken(user: { id: number; email: string; role: string }): string {
  return jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, {
    expiresIn: '7d',
  });
}

function resolveUserFromHeader(req: Request): AuthUser | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: number };
    const row = db
      .prepare(`SELECT id, name, email, role, city, phone, is_suspended FROM users WHERE id = ?`)
      .get(decoded.id) as AuthUser | undefined;
    if (!row || row.is_suspended) return null;
    return row;
  } catch {
    return null;
  }
}

export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction): void {
  const user = resolveUserFromHeader(req);
  if (user) req.user = user;
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const user = resolveUserFromHeader(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }
  req.user = user;
  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  const user = resolveUserFromHeader(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  req.user = user;
  next();
}
