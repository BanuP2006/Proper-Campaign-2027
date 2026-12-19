'use strict';

require('dotenv').config();

const path = require('node:path');
const express = require('express');
const db = require('./db');
const auth = require('./auth');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const RESOURCES_DIR = path.join(__dirname, 'resources');

app.use(express.json({ limit: '1mb' }));

// Public static assets (CSS, JS, images — never serves HTML directly without route guards)
app.use('/resources', express.static(RESOURCES_DIR));
app.get('/styles.css', (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'styles.css')));
app.get('/auth-ui.js', (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'auth-ui.js')));
app.get('/app.js', auth.requireAuth, (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'app.js')));
app.get('/admin.js', auth.requireAuth, auth.requireAdmin, (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'admin.js')));

/* ==========================================================================
   Public Auth Pages
   ========================================================================== */
app.get('/login', (req, res) => {
  const user = auth.getLiveUserFromRequest(req);
  if (user) {
    return res.redirect(user.role === 'admin' ? '/admin' : '/');
  }
  return res.sendFile(path.join(PUBLIC_DIR, 'login.html'));
});

app.get('/signup', (req, res) => {
  const user = auth.getLiveUserFromRequest(req);
  if (user) {
    return res.redirect(user.role === 'admin' ? '/admin' : '/');
  }
  return res.sendFile(path.join(PUBLIC_DIR, 'signup.html'));
});

/* ==========================================================================
   Protected Interface Pages
   ========================================================================== */
app.get('/', auth.requireAuth, (_req, res) => {
  return res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.get(['/admin', '/admin/users'], auth.requireAuth, auth.requireAdmin, (_req, res) => {
  return res.sendFile(path.join(PUBLIC_DIR, 'admin.html'));
});

/* ==========================================================================
   Auth API Routes
   ========================================================================== */
app.get('/api/auth/config', (_req, res) => {
  return res.json({
    googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  });
});

app.get('/api/auth/me', auth.requireAuth, (req, res) => {
  return res.json({ user: auth.sanitizeUser(req.user) });
});

app.post('/api/auth/logout', (_req, res) => {
  auth.clearSessionCookie(res);
  return res.json({ ok: true });
});

app.post('/api/auth/signup', async (req, res) => {
  try {
    const email = db.normalizeEmail(req.body && req.body.email);
    const name = String((req.body && req.body.name) || '').trim();
    const password = String((req.body && req.body.password) || '');

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (name.length < 2) {
      return res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const existing = db.getUserByEmail(email);
    if (existing && existing.password_hash) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    }

    const passwordHash = await auth.hashPassword(password);
    const isAdmin = auth.isSuperAdminEmail(email) || Boolean(existing && existing.role === 'admin');
    const role = isAdmin ? 'admin' : 'user';

    let user;
    if (existing) {
      const nextProvider = existing.provider === 'google' ? 'both' : 'local';
      user = db.updateUser(existing.id, {
        name: name || existing.name,
        password_hash: passwordHash,
        role,
        provider: nextProvider,
      });
    } else {
      user = db.createUser({
        email,
        name,
        passwordHash,
        role,
        provider: 'local',
      });
    }

    auth.setSessionCookie(res, user.id);
    return res.status(201).json({
      user: auth.sanitizeUser(user),
      redirectTo: user.role === 'admin' ? '/admin' : '/',
    });
  } catch (err) {
    console.error('[Signup Error]', err);
    return res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = db.normalizeEmail(req.body && req.body.email);
    const password = String((req.body && req.body.password) || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    let user = db.getUserByEmail(email);
    if (!user || !user.password_hash) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const ok = await auth.comparePassword(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (auth.isSuperAdminEmail(user.email) && user.role !== 'admin') {
      user = db.updateUser(user.id, { role: 'admin' });
    }

    auth.setSessionCookie(res, user.id);
    return res.json({
      user: auth.sanitizeUser(user),
      redirectTo: user.role === 'admin' ? '/admin' : '/',
    });
  } catch (err) {
    console.error('[Login Error]', err);
    return res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

app.post('/api/auth/google', async (req, res) => {
  try {
    const idToken = String((req.body && req.body.idToken) || '');
    if (!idToken) {
      return res.status(400).json({ error: 'Missing Google ID token.' });
    }

    const googleProfile = await auth.verifyGoogleIdToken(idToken);
    const existing = db.getUserByEmail(googleProfile.email);
    const isAdmin = auth.isSuperAdminEmail(googleProfile.email) || Boolean(existing && existing.role === 'admin');
    const role = isAdmin ? 'admin' : 'user';

    let user;
    if (existing) {
      const nextProvider = existing.password_hash ? 'both' : 'google';
      user = db.updateUser(existing.id, {
        name: existing.name || googleProfile.name,
        role,
        provider: nextProvider,
      });
    } else {
      user = db.createUser({
        email: googleProfile.email,
        name: googleProfile.name,
        passwordHash: null,
        role,
        provider: 'google',
      });
    }

    auth.setSessionCookie(res, user.id);
    return res.json({
      user: auth.sanitizeUser(user),
      redirectTo: user.role === 'admin' ? '/admin' : '/',
    });
  } catch (err) {
    const status = err.statusCode || 401;
    return res.status(status).json({ error: err.message || 'Google Sign-In verification failed.' });
  }
});

/* ==========================================================================
   Authenticated Read-Only Timetable API
   ========================================================================== */
app.get('/api/timetable', auth.requireAuth, (_req, res) => {
  return res.json({
    settings: db.getSiteSettings(),
    teachingWeeks: db.SEED_DATA.TEACHING_WEEKS,
    lecturers: db.SEED_DATA.LECTURERS,
    events: db.listOfficialEvents(),
  });
});

/* ==========================================================================
   Admin-Only Write & User Management APIs (403 Forbidden for non-admins)
   ========================================================================== */
app.put('/api/admin/settings', auth.requireAuth, auth.requireAdmin, (req, res) => {
  const body = req.body || {};
  if (body.start_date && !/^\d{4}-\d{2}-\d{2}$/.test(body.start_date)) {
    return res.status(400).json({ error: 'Invalid start_date format (expected YYYY-MM-DD).' });
  }
  if (body.end_date && !/^\d{4}-\d{2}-\d{2}$/.test(body.end_date)) {
    return res.status(400).json({ error: 'Invalid end_date format (expected YYYY-MM-DD).' });
  }
  const updated = db.updateSiteSettings(body, req.user.email);
  return res.json({ settings: updated });
});

app.post('/api/admin/events', auth.requireAuth, auth.requireAdmin, (req, res) => {
  const body = req.body || {};
  if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
    return res.status(400).json({ error: 'Valid date (YYYY-MM-DD) is required.' });
  }
  if (!body.title || !String(body.title).trim()) {
    return res.status(400).json({ error: 'Event title is required.' });
  }
  if (!body.type) {
    return res.status(400).json({ error: 'Event type is required.' });
  }
  const created = db.createOfficialEvent({
    ...body,
    title: String(body.title).trim(),
  });
  return res.status(201).json({ event: created });
});

app.put('/api/admin/events/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
  const updated = db.updateOfficialEvent(req.params.id, req.body || {});
  if (!updated) {
    return res.status(404).json({ error: 'Event not found.' });
  }
  return res.json({ event: updated });
});

app.delete('/api/admin/events/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
  const deleted = db.deleteOfficialEvent(req.params.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Event not found.' });
  }
  return res.json({ ok: true });
});

app.get('/api/admin/users', auth.requireAuth, auth.requireAdmin, (_req, res) => {
  const users = db.listUsers().map(auth.sanitizeUser);
  return res.json({ users });
});

app.post('/api/admin/users/preapprove', auth.requireAuth, auth.requireAdmin, (req, res) => {
  const email = db.normalizeEmail(req.body && req.body.email);
  const name = String((req.body && req.body.name) || '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid Google email address.' });
  }

  const existing = db.getUserByEmail(email);
  let user;
  if (existing) {
    user = db.updateUser(existing.id, {
      role: 'admin',
      name: existing.name || name,
    });
  } else {
    user = db.createUser({
      email,
      name,
      passwordHash: null,
      role: 'admin',
      provider: 'preapproved',
    });
  }

  return res.status(201).json({ user: auth.sanitizeUser(user) });
});

app.patch('/api/admin/users/:id/role', auth.requireAuth, auth.requireAdmin, (req, res) => {
  const targetId = Number(req.params.id);
  const nextRole = req.body && req.body.role;

  if (nextRole !== 'admin' && nextRole !== 'user') {
    return res.status(400).json({ error: 'Role must be "admin" or "user".' });
  }

  const target = db.getUserById(targetId);
  if (!target) {
    return res.status(404).json({ error: 'User not found.' });
  }

  if (nextRole === 'user' && target.id === req.user.id) {
    return res.status(400).json({ error: 'You cannot revoke your own admin access.' });
  }

  if (nextRole === 'user' && auth.isSuperAdminEmail(target.email)) {
    return res.status(400).json({ error: 'Super Admin accounts configured in SUPER_ADMIN_EMAILS cannot be demoted.' });
  }

  const updated = db.updateUser(target.id, { role: nextRole });
  return res.json({ user: auth.sanitizeUser(updated) });
});

app.listen(PORT, () => {
  console.log(`Proper campaign 2027 server running at http://localhost:${PORT}`);
});
