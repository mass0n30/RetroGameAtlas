if (require.main === module) {
  require('dotenv').config({ path: require('node:path').join(__dirname, '.env'), quiet: true });
}
const { readOnly, verifyReadOnly } = require('./db/prismaClient');
const express = require('express');
const cors = require('cors');
const passport = require('passport');
require('./config/passport');
const { indexRouter } = require('./routes/index');
const { signupRouter } = require('./routes/signup');
const { homeRouter } = require('./routes/home');

const app = express();
app.locals.readOnly = readOnly;
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(
  cors({
    origin:
      process.env.CLIENT_ORIGIN ||
      (process.env.NODE_ENV === 'production'
        ? 'https://retro-game-atlas.vercel.app'
        : 'http://localhost:5173'),
    methods: ['GET', 'POST', 'PUT'],
  }),
);
app.use((req, res, next) => {
  // Signing in only verifies credentials and issues a stateless bearer token.
  const login = req.method === 'POST' && req.path === '/';
  if (app.locals.readOnly && !['GET', 'HEAD'].includes(req.method) && !login) {
    return res.status(403).json({ message: 'Database changes are disabled in read-only mode.' });
  }
  next();
});
app.use(express.json({ limit: '16kb' }));
app.use(passport.initialize());

// Per-process guard. A multi-instance deployment should also limit at the edge.
function rateLimit(max, windowMs) {
  const hits = new Map();
  setInterval(() => {
    for (const [ip, entry] of hits) if (entry.end <= Date.now()) hits.delete(ip);
  }, windowMs).unref();
  return (req, res, next) => {
    let entry = hits.get(req.ip);
    if (!entry || entry.end <= Date.now()) {
      entry = { count: 0, end: Date.now() + windowMs };
      hits.set(req.ip, entry);
    }
    if (++entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.end - Date.now()) / 1000)));
      return res.status(429).json({ message: 'Too many requests. Please try again later.' });
    }
    next();
  };
}

app.get('/health', async (req, res) => {
  if (app.locals.readOnly) await verifyReadOnly();
  res.json({ ok: true, readOnly: Boolean(app.locals.readOnly) });
});
app.post(['/', '/sign-up'], rateLimit(20, 60000));
app.use('/', indexRouter);
app.use('/sign-up', signupRouter);
app.use('/home/details/data', rateLimit(30, 60000));
app.use('/home/marketplace', rateLimit(15, 60000));
app.use('/home/library', rateLimit(40, 60000));
app.use('/home/games', rateLimit(120, 60000));
app.use('/home', homeRouter);
app.use((req, res) => res.status(404).json({ message: 'Not found' }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Request too large' });
  console.error('Request failed', req.method, req.route?.path, err.name);
  res.status(500).json({ message: 'Unable to complete this request' });
});

async function start() {
  if (readOnly) await verifyReadOnly();
  const port = Number(process.env.PORT || 5000);
  app.listen(port, readOnly ? '127.0.0.1' : undefined, () => {
    console.log(`API listening on port ${port}${readOnly ? ' (PostgreSQL read-only)' : ''}`);
  });
}
if (require.main === module) {
  start().catch(() => {
    console.error('API startup failed. Check the database connection and read-only settings.');
    process.exit(1);
  });
}
module.exports = app;
