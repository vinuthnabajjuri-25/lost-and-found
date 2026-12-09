import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { initSchema } from './db.ts';
import { seedDatabaseIfEmpty } from './seed.ts';
import { cleanupCrossCategoryMatches } from './ai/orchestrator.ts';
import authRoutes from './routes/auth.ts';
import itemsRoutes from './routes/items.ts';
import matchesRoutes from './routes/matches.ts';
import verificationsRoutes from './routes/verifications.ts';
import notificationsRoutes from './routes/notifications.ts';
import dashboardRoutes from './routes/dashboard.ts';
import chatRoutes from './routes/chat.ts';

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json({ limit: '10mb' }));

const uploadsDir = path.join(process.cwd(), 'server', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));
app.use('/demo-images', express.static(path.join(process.cwd(), 'public', 'demo-images')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'FindIt AI Backend' });
});

app.use('/api/auth', authRoutes);
app.use('/api/items', itemsRoutes);
app.use('/api/matches', matchesRoutes);
app.use('/api/verifications', verificationsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api', dashboardRoutes);
app.use('/api/chat', chatRoutes);

// Serve production Vite build when dist exists
const distDir = path.join(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

async function bootstrap() {
  initSchema();
  await seedDatabaseIfEmpty();
  cleanupCrossCategoryMatches();

  app.listen(PORT, () => {
    console.log(`[FindIt AI] Backend running on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start FindIt AI server:', err);
  process.exit(1);
});
