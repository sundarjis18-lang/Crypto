const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const config = require('./config');
const { createDatabase } = require('./db/database');
const { createAuthRouter } = require('./routes/auth');
const { createDashboardRouter } = require('./routes/dashboard');
const { createAdminRouter } = require('./routes/admin');

function createApp(options = {}) {
  const db = options.db || createDatabase(options.dbPath || config.dbPath);
  const app = express();

  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
    })
  );

  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser(config.sessionSecret));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'cold-cipher-auth' });
  });

  app.use('/api/auth', createAuthRouter(db, { rateLimit: options.rateLimit }));
  app.use('/api/admin', createAdminRouter(db, { rateLimit: options.rateLimit }));
  app.use('/api', createDashboardRouter(db));

  const publicDir = path.resolve(__dirname, '..', 'public');
  app.use(express.static(publicDir));

  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api/')) {
      return res.sendFile(path.join(publicDir, 'index.html'));
    }
    return next();
  });

  app.use((err, _req, res, _next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON request payload.' });
    }
    if (config.nodeEnv !== 'test') {
      console.error('[server error]', err);
    }
    return res.status(500).json({ error: 'Internal server error. Please try again.' });
  });

  return { app, db };
}

if (require.main === module) {
  const { app, db } = createApp();
  const server = app.listen(config.port, () => {
    console.log(`COLD CIPHER auth server listening on http://localhost:${config.port}`);
  });

  const shutdown = () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createApp };
