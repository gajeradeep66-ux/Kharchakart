const mongoose = require('mongoose');

const RETRY_DELAY_MS = 10000;
let connectionPromise = null;
let listenersAttached = false;

const attachListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️  MongoDB disconnected');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('✅ MongoDB reconnected');
  });

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB error:', err.message);
  });
};

const connectDB = async () => {
  attachListeners();

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/kharchakart';

  if (!process.env.MONGODB_URI) {
    console.warn('⚠️  MONGODB_URI is not set — falling back to the local MongoDB URI.');
  }

  const options = {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    family: 4,
    retryWrites: true,
  };

  if (process.env.VERCEL) {
    connectionPromise = mongoose
      .connect(uri, options)
      .then((conn) => {
        console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
        return conn;
      })
      .catch((error) => {
        connectionPromise = null;
        console.error(`❌ MongoDB Connection Error: ${error.message}`);
        throw error;
      });
    return connectionPromise;
  }

  connectionPromise = (async () => {
    let attempt = 0;
    while (true) {
      attempt += 1;
      try {
        const conn = await mongoose.connect(uri, options);
        console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
        return conn;
      } catch (error) {
        console.error(
          `❌ MongoDB Connection Error (attempt ${attempt}): ${error.message}`
        );

        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      }
    }
  })().catch((err) => {
    connectionPromise = null;
    throw err;
  });

  return connectionPromise;
};

module.exports = connectDB;
