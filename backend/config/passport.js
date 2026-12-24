const passport = require('passport');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const LocalStrategy = require('passport-local').Strategy;
const { Strategy, ExtractJwt } = require('passport-jwt');
const { prisma } = require('../db/prismaClient');

const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret.trim()) < 32) {
  throw new Error('Set JWT_SECRET to a random secret of at least 32 bytes');
}

passport.use(
  new LocalStrategy(async (email, password, done) => {
    try {
      const user = await prisma.user.findUnique({ where: { email } });
      done(null, user && (await bcrypt.compare(password, user.password)) ? user : false);
    } catch (error) {
      done(error);
    }
  }),
);

passport.use(
  new Strategy(
    {
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: secret,
      algorithms: ['HS256'],
      issuer: 'retro-game-atlas',
    },
    async ({ id }, done) => {
      if (!Number.isSafeInteger(id) || id <= 0) return done(null, false);
      try {
        const user = await prisma.user.findUnique({
          where: { id },
          select: { id: true, alias: true, fname: true, lname: true, is_admin: true },
        });
        done(null, user || false);
      } catch (error) {
        done(error);
      }
    },
  ),
);

function authenticateUser(req, res, next) {
  passport.authenticate('local', { session: false }, (error, user) => {
    if (error) return next(error);
    if (!user) return res.status(401).json({ message: 'Incorrect email or password' });
    const token = jwt.sign({ id: user.id }, secret, {
      algorithm: 'HS256',
      issuer: 'retro-game-atlas',
      expiresIn: '2d',
    });
    res.set('Cache-Control', 'no-store').json({ token });
  })(req, res, next);
}

function requireUser(req, res, next) {
  res.set('Cache-Control', 'no-store');
  passport.authenticate('jwt', { session: false }, (error, user) => {
    if (error) return next(error);
    if (!user) return res.status(401).json({ message: 'Please sign in again' });
    req.user = user;
    next();
  })(req, res, next);
}

module.exports = { authenticateUser, requireUser };
