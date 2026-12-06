import mongoose from 'mongoose';

let memoryServer = null;

/**
 * Connects to MongoDB using MONGODB_URI, or falls back to mongodb-memory-server
 * during local development/testing when MONGODB_URI is not configured.
 */
export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim();

  if (uri) {
    if (mongoose.connection.readyState === 1) {
      return { mode: 'mongodb', uri };
    }
    await mongoose.connect(uri);
    console.log('[DB] Connected to MongoDB via MONGODB_URI');
    return { mode: 'mongodb', uri };
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('MONGODB_URI must be set in production.');
  }

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create();
  const memUri = memoryServer.getUri();
  await mongoose.connect(memUri);
  console.log('[DB] Connected to local in-memory MongoDB (dev fallback)');
  return { mode: 'memory', uri: memUri };
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
