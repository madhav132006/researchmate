import { connectDatabase } from '../server/src/config/db.js';
import { createApp } from '../server/src/index.js';

let appInstance = null;
let dbPromise = null;

export default async function handler(req, res) {
  if (!dbPromise) {
    dbPromise = connectDatabase();
  }
  await dbPromise;

  if (!appInstance) {
    appInstance = createApp();
  }
  return appInstance(req, res);
}
