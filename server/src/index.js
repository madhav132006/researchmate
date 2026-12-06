import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import { connectDatabase } from './config/db.js';
import mongoose from 'mongoose';
import { getActiveAIStatus } from './services/aiService.js';
import authRoutes from './routes/auth.js';
import projectRoutes from './routes/projects.js';
import paperRoutes from './routes/papers.js';
import synthesisRoutes from './routes/synthesis.js';
import noteRoutes from './routes/notes.js';
import recommendationRoutes from './routes/recommendations.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.warn('[Security] JWT_SECRET is not set in production — using the insecure development fallback.');
}

export function createApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (req, res) => {
    const aiStatus = getActiveAIStatus({
      provider: req.headers['x-ai-provider'],
      apiKey: req.headers['x-ai-key'],
      model: req.headers['x-ai-model'],
    });
    const dbState = mongoose.connection.readyState;
    res.json({
      status: 'ok',
      service: 'ResearchMate API',
      timestamp: new Date().toISOString(),
      database: dbState === 1 ? 'connected' : 'disconnected',
      ai: aiStatus,
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/papers', paperRoutes);
  app.use('/api/synthesis', synthesisRoutes);
  app.use('/api/notes', noteRoutes);
  app.use('/api/recommendations', recommendationRoutes);

  // Serve built React Vite SPA in production
  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  return app;
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const PORT = Number(process.env.PORT) || 5000;
  connectDatabase()
    .then(({ mode }) => {
      const app = createApp();
      app.listen(PORT, () => {
        console.log(`[Server] ResearchMate listening on http://localhost:${PORT} (DB: ${mode})`);
      });
    })
    .catch((err) => {
      console.error('[Startup Error]', err);
      process.exit(1);
    });
}
