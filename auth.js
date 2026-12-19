'use strict';

const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const db = require('./db');

const COOKIE_NAME = 'pc2027_session';
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function getSessionSecret() {
  return process.env.SESSION_SECRET || 'dev-only-insecure-session-secret-change-in-env';
}

function getSuperAdminEmails() {
  const raw = process.env.SUPER_ADMIN_EMAILS || '';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

function isSuperAdminEmail(email) {
  return getSuperAdminEmails().has(db.normalizeEmail(email));
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader) return map;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    map[key] = decodeURIComponent(val);
  });
  return map;
}

function setSessionCookie(res, userId) {
  const token = signToken({
    uid: userId,
    exp: Date.now() + SESSION_MAX_AGE_MS,
  });
  const isProd = process.env.NODE_ENV === 'production';
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_MAX_AGE_MS / 1000)}`,
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res) {
  const isProd = process.env.NODE_ENV === 'production';
  const parts = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name || '',
    role: user.role,
    provider: user.provider,
    isSuperAdmin: isSuperAdminEmail(user.email),
    createdAt: user.created_at,
  };
}

/**
 * Always resolves the user fresh from the database so role revocations take effect immediately.
 */
function getLiveUserFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  const session = verifyToken(cookies[COOKIE_NAME]);
  if (!session) return null;

  let user = db.getUserById(session.uid);
  if (!user) return null;

  if (isSuperAdminEmail(user.email) && user.role !== 'admin') {
    user = db.updateUser(user.id, { role: 'admin' });
  }
  return user;
}

function requireAuth(req, res, next) {
  const user = getLiveUserFromRequest(req);
  if (!user) {
    if (req.path.startsWith('/api/')) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    return res.redirect('/login');
  }
  req.user = user;
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    if (req.path.startsWith('/api/')) {
      return res.status(403).json({ error: 'Forbidden: Admin access required.' });
    }
    return res.redirect('/');
  }
  return next();
}

async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

async function comparePassword(password, hash) {
  if (!hash) return false;
  return bcrypt.compare(password, hash);
}

async function verifyGoogleIdToken(idToken) {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  if (!clientId) {
    const err = new Error('Google Sign-In is not configured on the server (missing GOOGLE_CLIENT_ID).');
    err.statusCode = 503;
    throw err;
  }
  const client = new OAuth2Client(clientId);
  const ticket = await client.verifyIdToken({
    idToken,
    audience: clientId,
  });
  const payload = ticket.getPayload();
  if (!payload || payload.email_verified !== true || !payload.email) {
    const err = new Error('Google account email must be verified.');
    err.statusCode = 403;
    throw err;
  }
  return {
    email: db.normalizeEmail(payload.email),
    name: payload.name || payload.email.split('@')[0],
  };
}

module.exports = {
  isSuperAdminEmail,
  setSessionCookie,
  clearSessionCookie,
  sanitizeUser,
  getLiveUserFromRequest,
  requireAuth,
  requireAdmin,
  hashPassword,
  comparePassword,
  verifyGoogleIdToken,
};
