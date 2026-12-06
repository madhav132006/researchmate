import { connectDatabase } from '../server/src/config/db.js';
import { createApp } from '../server/src/index.js';

export const maxDuration = 60;

let appInstance = null;
let dbPromise = null;

export default async function handler(req, res) {
  try {
    if (!dbPromise) {
      dbPromise = connectDatabase();
    }
    await dbPromise;
  } catch (err) {
    console.error('[Vercel] Database connection failed:', err.message);
    return res.status(503).json({
      error: 'Database unavailable. Ensure MONGODB_URI is configured.',
    });
  }

  if (!appInstance) {
    appInstance = createApp();
  }
  return appInstance(req, res);
}
