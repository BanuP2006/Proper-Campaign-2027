'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(__dirname, 'data', 'timetable.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function loadSeedModuleData() {
  const seedPath = path.join(__dirname, 'schedule-data.js');
  const code = fs.readFileSync(seedPath, 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  return sandbox.window.MODULE_SCHEDULE_DATA;
}

const SEED_DATA = loadSeedModuleData();

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT DEFAULT '',
      password_hash TEXT,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin')),
      provider TEXT NOT NULL DEFAULT 'local',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      site_title TEXT NOT NULL,
      module_subtitle TEXT NOT NULL,
      footer_source TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      day_start TEXT NOT NULL,
      day_end TEXT NOT NULL,
      ospe_revision_date TEXT NOT NULL,
      updated_by TEXT DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS official_events (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      start_time TEXT,
      end_time TEXT,
      type TEXT NOT NULL,
      subject TEXT,
      sub_label TEXT DEFAULT '',
      department TEXT DEFAULT '',
      title TEXT NOT NULL,
      lecturers_json TEXT NOT NULL DEFAULT '[]',
      venue TEXT DEFAULT '',
      topics_json TEXT NOT NULL DEFAULT '[]',
      group_details_json TEXT NOT NULL DEFAULT '[]',
      missing_groups_json TEXT NOT NULL DEFAULT '[]',
      whole_batch INTEGER NOT NULL DEFAULT 1,
      note TEXT DEFAULT ''
    );
  `);

  const now = new Date().toISOString();

  const settingsCount = db.prepare('SELECT COUNT(*) AS c FROM site_settings').get().c;
  if (settingsCount === 0) {
    db.prepare(`
      INSERT INTO site_settings (
        id, site_title, module_subtitle, footer_source,
        start_date, end_date, day_start, day_end, ospe_revision_date,
        updated_by, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'Proper campaign 2027',
      SEED_DATA.MODULE_META.subtitle || 'Blood, Lymph & Immunology \u00b7 Batch 37 \u00b7 Phase I',
      SEED_DATA.MODULE_META.footer || 'Source: Blood, Lymph & Immunology Module \u2013 Batch 37 \u2013 2026 Phase I timetable',
      '2026-11-09',
      '2027-01-08',
      '07:00',
      '22:00',
      SEED_DATA.MODULE_META.ospeRevisionDate || '2027-01-08',
      'system-seed',
      now
    );
  }

  const eventsCount = db.prepare('SELECT COUNT(*) AS c FROM official_events').get().c;
  if (eventsCount === 0 && Array.isArray(SEED_DATA.EVENTS)) {
    const insertEvent = db.prepare(`
      INSERT INTO official_events (
        id, date, start_time, end_time, type, subject, sub_label,
        department, title, lecturers_json, venue, topics_json,
        group_details_json, missing_groups_json, whole_batch, note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const ev of SEED_DATA.EVENTS) {
      insertEvent.run(
        ev.id,
        ev.date,
        ev.start || null,
        ev.end || null,
        ev.type,
        ev.subject || null,
        ev.subLabel || '',
        ev.department || '',
        ev.title,
        JSON.stringify(ev.lecturers || []),
        ev.venue || '',
        JSON.stringify(ev.topics || []),
        JSON.stringify(ev.groupDetails || []),
        JSON.stringify(ev.missingGroups || []),
        ev.wholeBatch ? 1 : 0,
        ev.note || ''
      );
    }
  }
}

initSchema();

/* ==========================================================================
   User Queries
   ========================================================================== */
function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function getUserByEmail(email) {
  const clean = normalizeEmail(email);
  return db.prepare('SELECT * FROM users WHERE email = ?').get(clean) || null;
}

function getUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(Number(id)) || null;
}

function listUsers() {
  return db
    .prepare('SELECT id, email, name, role, provider, created_at, updated_at FROM users ORDER BY CASE WHEN role = \'admin\' THEN 0 ELSE 1 END, email ASC')
    .all();
}

function createUser({ email, name, passwordHash, role, provider }) {
  const now = new Date().toISOString();
  const clean = normalizeEmail(email);
  const result = db.prepare(`
    INSERT INTO users (email, name, password_hash, role, provider, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(clean, name || '', passwordHash || null, role || 'user', provider || 'local', now, now);
  return getUserById(result.lastInsertRowid);
}

function updateUser(id, fields) {
  const current = getUserById(id);
  if (!current) return null;
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE users
    SET name = ?, password_hash = ?, role = ?, provider = ?, updated_at = ?
    WHERE id = ?
  `).run(
    fields.name !== undefined ? fields.name : current.name,
    fields.password_hash !== undefined ? fields.password_hash : current.password_hash,
    fields.role !== undefined ? fields.role : current.role,
    fields.provider !== undefined ? fields.provider : current.provider,
    now,
    current.id
  );
  return getUserById(current.id);
}

/* ==========================================================================
   Site Settings & Official Events Queries
   ========================================================================== */
function getSiteSettings() {
  return db.prepare('SELECT * FROM site_settings WHERE id = 1').get();
}

function updateSiteSettings(updates, updatedByEmail) {
  const current = getSiteSettings();
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE site_settings
    SET site_title = ?, module_subtitle = ?, footer_source = ?,
        start_date = ?, end_date = ?, day_start = ?, day_end = ?,
        ospe_revision_date = ?, updated_by = ?, updated_at = ?
    WHERE id = 1
  `).run(
    updates.site_title !== undefined ? String(updates.site_title).trim() : current.site_title,
    updates.module_subtitle !== undefined ? String(updates.module_subtitle).trim() : current.module_subtitle,
    updates.footer_source !== undefined ? String(updates.footer_source).trim() : current.footer_source,
    updates.start_date !== undefined ? String(updates.start_date).trim() : current.start_date,
    updates.end_date !== undefined ? String(updates.end_date).trim() : current.end_date,
    updates.day_start !== undefined ? String(updates.day_start).trim() : current.day_start,
    updates.day_end !== undefined ? String(updates.day_end).trim() : current.day_end,
    updates.ospe_revision_date !== undefined ? String(updates.ospe_revision_date).trim() : current.ospe_revision_date,
    updatedByEmail || '',
    now
  );
  return getSiteSettings();
}

function rowToEvent(row) {
  return {
    id: row.id,
    date: row.date,
    start: row.start_time || null,
    end: row.end_time || null,
    type: row.type,
    subject: row.subject || null,
    subLabel: row.sub_label || '',
    department: row.department || '',
    title: row.title,
    lecturers: JSON.parse(row.lecturers_json || '[]'),
    venue: row.venue || '',
    topics: JSON.parse(row.topics_json || '[]'),
    groupDetails: JSON.parse(row.group_details_json || '[]'),
    missingGroups: JSON.parse(row.missing_groups_json || '[]'),
    wholeBatch: Boolean(row.whole_batch),
    note: row.note || '',
  };
}

function listOfficialEvents() {
  const rows = db
    .prepare('SELECT * FROM official_events ORDER BY date ASC, COALESCE(start_time, \'99:99\') ASC, id ASC')
    .all();
  return rows.map(rowToEvent);
}

function getOfficialEventById(id) {
  const row = db.prepare('SELECT * FROM official_events WHERE id = ?').get(id);
  return row ? rowToEvent(row) : null;
}

function createOfficialEvent(ev) {
  const id = ev.id || `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  db.prepare(`
    INSERT INTO official_events (
      id, date, start_time, end_time, type, subject, sub_label,
      department, title, lecturers_json, venue, topics_json,
      group_details_json, missing_groups_json, whole_batch, note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    ev.date,
    ev.start || null,
    ev.end || null,
    ev.type,
    ev.subject || null,
    ev.subLabel || '',
    ev.department || '',
    ev.title,
    JSON.stringify(ev.lecturers || []),
    ev.venue || '',
    JSON.stringify(ev.topics || []),
    JSON.stringify(ev.groupDetails || []),
    JSON.stringify(ev.missingGroups || []),
    ev.wholeBatch === false ? 0 : 1,
    ev.note || ''
  );
  return getOfficialEventById(id);
}

function updateOfficialEvent(id, ev) {
  const existing = getOfficialEventById(id);
  if (!existing) return null;
  db.prepare(`
    UPDATE official_events
    SET date = ?, start_time = ?, end_time = ?, type = ?, subject = ?, sub_label = ?,
        department = ?, title = ?, lecturers_json = ?, venue = ?, topics_json = ?,
        group_details_json = ?, missing_groups_json = ?, whole_batch = ?, note = ?
    WHERE id = ?
  `).run(
    ev.date !== undefined ? ev.date : existing.date,
    ev.start !== undefined ? (ev.start || null) : existing.start,
    ev.end !== undefined ? (ev.end || null) : existing.end,
    ev.type !== undefined ? ev.type : existing.type,
    ev.subject !== undefined ? (ev.subject || null) : existing.subject,
    ev.subLabel !== undefined ? ev.subLabel : existing.subLabel,
    ev.department !== undefined ? ev.department : existing.department,
    ev.title !== undefined ? ev.title : existing.title,
    JSON.stringify(ev.lecturers !== undefined ? ev.lecturers : existing.lecturers),
    ev.venue !== undefined ? ev.venue : existing.venue,
    JSON.stringify(ev.topics !== undefined ? ev.topics : existing.topics),
    JSON.stringify(ev.groupDetails !== undefined ? ev.groupDetails : existing.groupDetails),
    JSON.stringify(ev.missingGroups !== undefined ? ev.missingGroups : existing.missingGroups),
    ev.wholeBatch !== undefined ? (ev.wholeBatch ? 1 : 0) : (existing.wholeBatch ? 1 : 0),
    ev.note !== undefined ? ev.note : existing.note,
    id
  );
  return getOfficialEventById(id);
}

function deleteOfficialEvent(id) {
  const result = db.prepare('DELETE FROM official_events WHERE id = ?').run(id);
  return result.changes > 0;
}

module.exports = {
  db,
  SEED_DATA,
  normalizeEmail,
  getUserByEmail,
  getUserById,
  listUsers,
  createUser,
  updateUser,
  getSiteSettings,
  updateSiteSettings,
  listOfficialEvents,
  getOfficialEventById,
  createOfficialEvent,
  updateOfficialEvent,
  deleteOfficialEvent,
};
