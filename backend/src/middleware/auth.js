const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const User = require('../models/User');
const { HttpError } = require('../services/httpError');

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new HttpError(401, 'Login required.');
    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch (e) {
      throw new HttpError(401, 'Session expired or invalid. Please login again.');
    }
    const user = await User.findById(payload.sub);
    if (!user) throw new HttpError(401, 'Account no longer exists.');
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new HttpError(403, 'You do not have permission for this action.'));
    }
    next();
  };
}

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

module.exports = { requireAuth, requireRole, signToken };
