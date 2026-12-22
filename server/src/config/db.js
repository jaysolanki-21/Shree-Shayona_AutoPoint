const mongoose = require('mongoose');
const env = require('./env');

mongoose.set('strictQuery', true);

let listenersRegistered = false;
let hasConnectedOnce = false;
let isIntentionalDisconnect = false;
let connectionPromise = null;

const redactMongoUri = (uri) => {
  if (!uri || typeof uri !== 'string') return '(empty)';
  return uri.replace(/(mongodb(?:\+srv)?:\/\/)([^@/]+@)/i, '$1***:***@');
};

const validateMongoUri = (uri) => {
  const trimmed = typeof uri === 'string' ? uri.trim() : '';
  if (!trimmed) {
    const err = new Error('MONGODB_URI is missing. Set MONGODB_URI in server/.env.');
    err.code = 'MISSING_MONGODB_URI';
    throw err;
  }

  if (!/^mongodb(?:\+srv)?:\/\/.+/i.test(trimmed)) {
    const err = new Error(
      'Invalid MONGODB_URI format. Expected a URI starting with mongodb:// or mongodb+srv://.'
    );
    err.code = 'INVALID_MONGODB_URI';
    throw err;
  }

  return trimmed;
};

const classifyMongoError = (err) => {
  const rawMessage = err?.message || 'Unknown database connection error';
  const code = err?.code;
  const name = err?.name || '';

  if (code === 'MISSING_MONGODB_URI') {
    return {
      category: 'Missing Configuration',
      diagnostic: 'MONGODB_URI is not defined in environment variables.',
      hint: 'Ensure MONGODB_URI is set in server/.env before starting the server.',
      detail: rawMessage,
    };
  }

  if (code === 'INVALID_MONGODB_URI' || name === 'MongoParseError') {
    return {
      category: 'Invalid Connection URI',
      diagnostic: 'The supplied MONGODB_URI is malformed or cannot be parsed.',
      hint: 'Check scheme (mongodb:// or mongodb+srv://), hostname, and URL-encoded special characters in the password.',
      detail: rawMessage,
    };
  }

  if (
    code === 8000 ||
    code === 18 ||
    /auth|bad auth|authentication failed|scram/i.test(rawMessage)
  ) {
    return {
      category: 'Authentication Failed',
      diagnostic: 'MongoDB rejected the database username or password.',
      hint: 'Verify the Atlas database user credentials in MONGODB_URI.',
      detail: rawMessage,
    };
  }

  if (/ETIMEDOUT|timed out|timeout/i.test(rawMessage) || code === 'ETIMEDOUT') {
    return {
      category: 'Connection Timeout / Network Access',
      diagnostic:
        'Timed out connecting to MongoDB Atlas (network/IP whitelist issue or shard packet timeout on port 27017).',
      hint: 'Verify your current public IP is allowed in MongoDB Atlas Network Access and outbound port 27017 is reachable.',
      detail: rawMessage,
    };
  }

  if (
    name === 'MongoServerSelectionError' ||
    /ReplicaSetNoPrimary|ECONNREFUSED|ENOTFOUND|ESERVFAIL|whitelist|MongoNetworkError/i.test(
      rawMessage
    )
  ) {
    return {
      category: 'Server Unavailable / IP Whitelist',
      diagnostic:
        'MongoDB server is unreachable or blocked (IP address not allow-listed, DNS lookup failure, or cluster unavailable).',
      hint: 'Check Atlas Network Access allow-list, internet/DNS connectivity, and cluster status.',
      detail: rawMessage,
    };
  }

  return {
    category: 'Database Connection Error',
    diagnostic: 'Unable to establish connection to MongoDB.',
    hint: 'Inspect network connectivity and MONGODB_URI settings.',
    detail: rawMessage,
  };
};

const registerConnectionListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    const isReconnect = hasConnectedOnce;
    hasConnectedOnce = true;
    if (!env.isTest && !isReconnect) {
      // eslint-disable-next-line no-console
      console.log('[SSAP DATABASE] MongoDB connected successfully!');
      // eslint-disable-next-line no-console
      console.log(`[SSAP DATABASE] Database: ${mongoose.connection.name || 'unknown'}`);
    }
  });

  mongoose.connection.on('disconnected', () => {
    if (!env.isTest && hasConnectedOnce && !isIntentionalDisconnect) {
      // eslint-disable-next-line no-console
      console.warn('[SSAP DATABASE] MongoDB connection lost!');
      // eslint-disable-next-line no-console
      console.warn('[SSAP DATABASE] Attempting to reconnect...');
    }
  });

  mongoose.connection.on('reconnected', () => {
    if (!env.isTest) {
      // eslint-disable-next-line no-console
      console.log('[SSAP DATABASE] MongoDB reconnected successfully!');
      // eslint-disable-next-line no-console
      console.log(`[SSAP DATABASE] Database: ${mongoose.connection.name || 'unknown'}`);
    }
  });

  mongoose.connection.on('error', (err) => {
    if (!env.isTest && !isIntentionalDisconnect) {
      const info = classifyMongoError(err);
      // eslint-disable-next-line no-console
      console.error(`[SSAP DATABASE] Connection error (${info.category}): ${info.diagnostic}`);
    }
  });
};

const connectDB = async (uri = env.mongodbUri) => {
  const validUri = validateMongoUri(uri);
  isIntentionalDisconnect = false;
  registerConnectionListeners();

  // Reuse active connection if already connected
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  // Deduplicate concurrent in-flight connection attempts so mongoose.connect runs only once
  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = mongoose
    .connect(validUri, {
      autoIndex: !env.isProduction,
      family: 4,
      serverSelectionTimeoutMS: env.isTest ? 10000 : 30000,
      connectTimeoutMS: 20000,
      socketTimeoutMS: 45000,
    })
    .finally(() => {
      connectionPromise = null;
    });

  return connectionPromise;
};

const disconnectDB = async () => {
  isIntentionalDisconnect = true;
  connectionPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  hasConnectedOnce = false;
};

const isDbConnected = () => mongoose.connection.readyState === 1;

module.exports = {
  connectDB,
  disconnectDB,
  isDbConnected,
  validateMongoUri,
  classifyMongoError,
  redactMongoUri,
};
