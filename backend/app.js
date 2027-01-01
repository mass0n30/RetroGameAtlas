if (require.main === module) {
  require('dotenv').config({ path: require('node:path').join(__dirname, '.env'), quiet: true });
}
const development = process.env.NODE_ENV === 'development';
const express = require('express');
const cors = require('cors');
const passport = require('passport');
require('./config/passport');
const { indexRouter } = require('./routes/index');
const { signupRouter } = require('./routes/signup');
const { homeRouter } = require('./routes/home');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(
  cors({
    origin:
      process.env.CLIENT_ORIGIN ||
      (process.env.NODE_ENV === 'production'
        ? 'https://retro-game-atlas.vercel.app'
        : 'http://localhost:5175'),
    methods: ['GET', 'POST', 'PUT'],
    exposedHeaders: ['Retry-After'],
  }),
);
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

app.get('/health', (req, res) => res.json({ ok: true }));
app.post(['/', '/sign-up'], rateLimit(20, 60000));
app.use('/', indexRouter);
app.use('/sign-up', signupRouter);
// Probing leaderboards for a playable run must not exhaust the budget for other panels.
const recordsLimit = rateLimit(30, 60000);
const mediaLimit = rateLimit(30, 60000);
app.use('/home/details/data', (req, res, next) => {
  const limit = req.path.startsWith('/runs/') ? recordsLimit : mediaLimit;
  limit(req, res, next);
});
app.use('/home/marketplace', rateLimit(15, 60000));
app.use('/home/library', rateLimit(40, 60000));
app.use('/home/games', rateLimit(120, 60000));
app.use('/home', homeRouter);
app.use((req, res) => res.status(404).json({ message: 'Not found' }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Request too large' });
  if (err.retryAt) {
    res.set('Retry-After', String(Math.max(1, Math.ceil((err.retryAt - Date.now()) / 1000))));
    return res.status(503).json({ message: 'This service is temporarily unavailable.' });
  }
  console.error('Request failed', req.method, req.route?.path, err.name);
  res.status(500).json({ message: 'Unable to complete this request' });
});

if (require.main === module) {
  const port = Number(process.env.PORT || 5000);
  app.listen(port, development ? '127.0.0.1' : undefined, () => {
    console.log(`API listening on port ${port}`);
  });
}
module.exports = app;
