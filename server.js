/* eslint-disable no-console */
import mongoose from 'mongoose';
import app from './app.js';

// Vercel serverless handler.
// On serverless we must NOT call app.listen() and we must NOT hold a persistent
// MongoDB connection across invocations. We lazily connect on first request and
// cache the connection for warm invocations.

let cachedConnection = null;

async function connectDB() {
  if (cachedConnection && mongoose.connection.readyState === 1) {
    console.info('[database] reusing active MongoDB connection');
    return cachedConnection;
  }

  if (!process.env.DATABASE || !process.env.DATABASE_PASSWORD) {
    throw new Error(
      'Missing DATABASE or DATABASE_PASSWORD environment variable.',
    );
  }

  const DB_URI = process.env.DATABASE.replace(
    '<DATABASE_PASSWORD>',
    process.env.DATABASE_PASSWORD,
  );

  if (DB_URI.includes('<DATABASE_PASSWORD>')) {
    throw new Error('DATABASE must include a replaceable <DATABASE_PASSWORD> placeholder.');
  }

  // Buffer commands until the connection is established so the very first
  // invocation does not race against the connect() promise.
  mongoose.set('strictQuery', true);
  console.info('[database] opening MongoDB connection');
  cachedConnection = mongoose
    .connect(DB_URI, {
      serverSelectionTimeoutMS: 10000,
      bufferCommands: true,
    })
    .then(() => mongoose.connection);

  await cachedConnection;
  console.info('[database] MongoDB connection established');
  return cachedConnection;
}

process.on('uncaughtException', (err) => {
  console.log(err.name, err.message);
  console.log('Uncaught Exception! 💥 Shutting Down...');
});

process.on('unhandledRejection', (err) => {
  console.log(err && err.name, err && err.message);
  console.log('Unhandled Rejection! 💥');
});

// Export the Express app as the serverless function entry point.
// `@vercel/node` will invoke this default export with (req, res).
export default async function handler(req, res) {
  const requestId = req.headers['x-vercel-id'] || `${Date.now()}-${Math.random()}`;
  console.info(`[request:${requestId}] ${req.method} ${req.url}`);

  try {
    await connectDB();
  } catch (err) {
    console.error(`[request:${requestId}] database connection failed`, {
      name: err.name,
      message: err.message,
      stack: err.stack,
      readyState: mongoose.connection.readyState,
    });
    res.status(500).json({
      status: 'error',
      message: 'Database connection failed',
    });
    return;
  }
  return app(req, res);
}

// Allow running this file directly for local dev parity:
// `node server.js` will start a normal HTTP server.
const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].endsWith('server.js');

if (isMain) {
  const startServer = async () => {
    try {
      // Do not accept local requests until MongoDB is ready. Otherwise Mongoose
      // buffers queries and clients receive a misleading buffering timeout.
      await connectDB();

      const port = process.env.PORT || 8000;
      const server = app.listen(port, () => {
        console.log(`Server running on ${port}`);
      });

      process.on('unhandledRejection', (err) => {
        console.log(err && err.name, err && err.message);
        console.log('Unhandled Rejection! 💥 Shutting Down...');
        server.close(() => process.exit(1));
      });
    } catch (err) {
      console.error('Unable to start the API because the database connection failed.');
      if (process.env.NODE_ENV === 'development') {
        console.error(err);
      }
      process.exit(1);
    }
  };

  startServer();
}
