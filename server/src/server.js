const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('./config/env');
const {
  connectDB,
  disconnectDB,
  validateMongoUri,
  classifyMongoError,
  redactMongoUri,
  isDbConnected,
} = require('./config/db');
const User = require('./models/User');
const { ensureDefaultRolesSeeded } = require('./services/roleService');
const createApp = require('./app');
const { startFollowUpScheduler } = require('./jobs/followUpScheduler');

const classifyServerError = (err, port) => {
  const code = err?.code || '';
  const detail = redactMongoUri(err?.message || 'Unknown server error');

  if (code === 'EACCES') {
    return {
      category: 'Port Permission Denied (EACCES)',
      diagnostic: `OS denied permission to bind TCP port ${port} on 0.0.0.0.`,
      hint:
        process.platform === 'win32'
          ? `On Windows, port ${port} may fall inside a system-reserved excluded port range (check "netsh interface ipv4 show excludedportrange protocol=tcp"). Configure an unreserved PORT (e.g. 5500) in server/.env for local development.`
          : `Port ${port} requires elevated privileges or is restricted by OS policy. Configure PORT >= 1024 in your environment.`,
      detail,
    };
  }

  if (code === 'EADDRINUSE') {
    return {
      category: 'Port Already In Use (EADDRINUSE)',
      diagnostic: `Port ${port} is already occupied by another running process.`,
      hint: `Stop the process using port ${port} or set a different PORT in server/.env.`,
      detail,
    };
  }

  return {
    category: 'HTTP Server Startup Error',
    diagnostic: `HTTP server failed to start on port ${port}.`,
    hint: 'Check server port configuration and host network permissions.',
    detail,
  };
};

const startServer = async () => {
  // eslint-disable-next-line no-console
  console.log('\n[SSAP] Starting backend server...');

  let validUri;
  try {
    validUri = validateMongoUri(env.mongodbUri);
    const isAtlasUri =
      validUri.startsWith('mongodb+srv://') || validUri.includes('.mongodb.net');

    // eslint-disable-next-line no-console
    console.log(
      isAtlasUri
        ? '[SSAP] Connecting to MongoDB Atlas...'
        : '[SSAP] Connecting to MongoDB...'
    );

    await connectDB(validUri);

    if (!isDbConnected()) {
      throw new Error('MongoDB connection did not reach ready state');
    }

    await ensureDefaultRolesSeeded();
  } catch (dbErr) {
    const info = classifyMongoError(dbErr);
    // eslint-disable-next-line no-console
    console.error(`\n[SSAP DATABASE] Connection failed (${info.category}): ${info.diagnostic}`);
    // eslint-disable-next-line no-console
    console.error(`[SSAP DATABASE] Hint: ${info.hint}`);
    // eslint-disable-next-line no-console
    console.error(`[SSAP API] Server startup aborted: ${redactMongoUri(info.detail)}`);
    process.exit(1);
  }

  const app = createApp();
  const server = http.createServer(app);

  const io = new Server(server, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      if (!isDbConnected()) {
        return next(new Error('Database unavailable'));
      }
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }
      const payload = jwt.verify(token, env.jwt.accessSecret);
      if (payload.type !== 'access') {
        return next(new Error('Invalid token type'));
      }
      const user = await User.findOne({ _id: payload.sub, isDeleted: false, isActive: true }).lean();
      if (!user) {
        return next(new Error('User not found or inactive'));
      }
      socket.user = { id: user._id.toString(), role: user.role };
      return next();
    } catch (err) {
      return next(new Error('Unauthorized socket connection'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.user.id}`);
    socket.join(`role:${socket.user.role}`);
  });

  app.set('io', io);
  const stopScheduler = startFollowUpScheduler(io);

  let isShuttingDown = false;
  const shutdown = async (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    // eslint-disable-next-line no-console
    console.log(`\n[SSAP API] ${signal} received, shutting down gracefully...`);
    stopScheduler();

    const forceTimer = setTimeout(() => {
      if (typeof server.closeAllConnections === 'function') {
        server.closeAllConnections();
      }
    }, 5000);
    forceTimer.unref();

    io.close();
    server.close(async (closeErr) => {
      clearTimeout(forceTimer);
      try {
        await disconnectDB();
        // eslint-disable-next-line no-console
        console.log('[SSAP DATABASE] MongoDB connection closed cleanly.');
        process.exit(closeErr ? 1 : 0);
      } catch (dbErr) {
        // eslint-disable-next-line no-console
        console.error('[SSAP DATABASE] Error closing MongoDB connection:', dbErr.message);
        process.exit(1);
      }
    });
  };

  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));

  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(env.port, '0.0.0.0', () => {
        server.removeListener('error', reject);
        // eslint-disable-next-line no-console
        console.log(`\n[SSAP API] Listening on 0.0.0.0:${env.port} (${env.nodeEnv})`);
        // eslint-disable-next-line no-console
        console.log('[SSAP] Server startup completed successfully.');
        resolve();
      });
    });
  } catch (listenErr) {
    stopScheduler();
    io.close();
    await disconnectDB().catch(() => {});

    const info = classifyServerError(listenErr, env.port);
    // eslint-disable-next-line no-console
    console.error(`\n[SSAP API] Startup failed (${info.category}): ${info.diagnostic}`);
    // eslint-disable-next-line no-console
    console.error(`[SSAP API] Hint: ${info.hint}`);
    // eslint-disable-next-line no-console
    console.error(`[SSAP API] Server startup aborted: ${info.detail}`);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer().catch(async (err) => {
    await disconnectDB().catch(() => {});
    // eslint-disable-next-line no-console
    console.error(`\n[SSAP API] Unexpected startup error: ${redactMongoUri(err?.message || String(err))}`);
    process.exit(1);
  });
}

module.exports = {
  startServer,
  classifyServerError,
};
