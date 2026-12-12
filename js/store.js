/* LifeOS store.js
   The ONLY file allowed to touch localStorage.
   Every record gets: id, createdAt, updatedAt. */
const Store = (() => {
  'use strict';

  const PREFIX = 'lifeos:';
  const META = 'meta';
  const SCHEMA_VERSION = 2;
  const TIMEZONE = 'Asia/Bangkok';
  const CURRENCY = 'THB';
  const DEFAULT_SETTINGS = { theme: 'sunset', pixelFont: false, timezone: TIMEZONE, currency: CURRENCY };

  const bus = new EventTarget();
  const corrupt = new Set();   // collections that failed to parse: never overwritten
  let readOnly = false;        // true if data is from a newer app or a migration failed

  const emit = (type, detail) => bus.dispatchEvent(new CustomEvent(type, { detail }));
  const on = (type, fn) => bus.addEventListener(type, (e) => fn(e.detail));

  /* ---------- helpers ---------- */
  function uid() {
    if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }
  const now = () => new Date().toISOString();

  // Date key like "2025-01-31" in Bangkok time
  function todayKey(d = new Date()) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(d);
  }
  function money(n) {
    return new Intl.NumberFormat('th-TH', { style: 'currency', currency: CURRENCY }).format(n || 0);
  }

  /* ---------- raw read / write ---------- */
  function read(name, fallback) {
    let raw;
    try { raw = localStorage.getItem(PREFIX + name); }
    catch (e) { emit('error', { type: 'storage-unavailable', message: e.message }); return fallback; }
    if (raw === null) return fallback;
    try { return JSON.parse(raw); }
    catch (e) {
      corrupt.add(name);
      console.error('[Store] Could not parse "' + name + '". Writes to it are blocked.', e);
      emit('corrupt', { name });
      return fallback;
    }
  }

  function write(name, value) {
    if (readOnly) return false;
    if (corrupt.has(name)) return false;
    try { localStorage.setItem(PREFIX + name, JSON.stringify(value)); }
    catch (e) {
      emit('error', { type: 'write-failed', name, message: e.message });
      return false;
    }
    if (name !== META) {
      const meta = read(META, {}) || {};
      meta.lastChangeAt = now();
      try { localStorage.setItem(PREFIX + META, JSON.stringify(meta)); } catch (e) { /* ignore */ }
    }
    emit('change', { name });
    return true;
  }

  function allNames() {
    const names = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) names.push(k.slice(PREFIX.length));
    }
    return names;
  }

  /* ---------- collections (arrays of records) ---------- */
  function list(name) {
    const v = read(name, []);
    return Array.isArray(v) ? v : [];
  }
  function get(name, id) {
    return list(name).find((r) => r.id === id) || null;
  }
  function add(name, data) {
    const items = list(name);
    if (corrupt.has(name)) return null;
    const t = now();
    const rec = { ...data, id: uid(), createdAt: t, updatedAt: t };
    items.push(rec);
    return write(name, items) ? rec : null;
  }
  function update(name, id, patch) {
    const items = list(name);
    if (corrupt.has(name)) return null;
    const i = items.findIndex((r) => r.id === id);
    if (i === -1) return null;
    const old = items[i];
    items[i] = { ...old, ...patch, id: old.id, createdAt: old.createdAt, updatedAt: now() };
    return write(name, items) ? items[i] : null;
  }
  function remove(name, id) {
    const items = list(name);
    if (corrupt.has(name)) return false;
    const next = items.filter((r) => r.id !== id);
    if (next.length === items.length) return false;
    return write(name, next);
  }
  function clear(name) {
    if (corrupt.has(name)) return false;
    return write(name, []);
  }

  /* ---------- settings ---------- */
  function settings() {
    const s = read('settings', {});
    return { ...DEFAULT_SETTINGS, ...(s && typeof s === 'object' ? s : {}) };
  }
  function saveSettings(patch) {
    return write('settings', { ...settings(), ...patch });
  }

  /* ---------- schema versioning + migrations ---------- */
  // When a later phase changes the data shape:
  //   1. bump SCHEMA_VERSION
  //   2. add a step below. Each step must THROW if it cannot finish.
  const MIGRATIONS = {
    // v1 -> v2: parked -> paused, dropped -> ended (also the first word of old log lines)
    2: () => {
      const items = read('quests', []);
      if (corrupt.has('quests')) throw new Error('quests could not be read');
      if (!Array.isArray(items) || !items.length) return;
      const names = { parked: 'paused', dropped: 'ended' };
      const next = items.map((q) => {
        const out = { ...q, status: names[q.status] || q.status };
        if (Array.isArray(q.log)) {
          out.log = q.log.map((l) => ({
            ...l,
            text: String(l.text || '').replace(/^Parked/, 'Paused').replace(/^Dropped/, 'Ended')
          }));
        }
        return out;
      });
      if (!write('quests', next)) throw new Error('quests could not be saved');
    }
  };

  function migrate() {
    const meta = read(META, null);
    if (corrupt.has(META)) { readOnly = true; emit('error', { type: 'meta-corrupt' }); return; }

    if (!meta || typeof meta !== 'object') {
      write(META, { schemaVersion: SCHEMA_VERSION, createdAt: now(), lastExportAt: null, lastChangeAt: null });
      return;
    }
    if (meta.schemaVersion > SCHEMA_VERSION) {
      readOnly = true;
      emit('error', { type: 'newer-data' });
      return;
    }
    let v = meta.schemaVersion;
    while (v < SCHEMA_VERSION) {
      const step = MIGRATIONS[v + 1];
      if (typeof step !== 'function') { readOnly = true; emit('error', { type: 'missing-migration', from: v }); return; }
      try { step(); }
      catch (e) { readOnly = true; emit('error', { type: 'migration-failed', message: e.message }); return; }
      v += 1;
      const fresh = read(META, {}) || {};   // re-read: the step may have updated lastChangeAt
      fresh.schemaVersion = v;
      write(META, fresh);
    }
  }

  /* ---------- backup: export / import ---------- */
  function exportAll() {
    const data = {};
    const skipped = [];
    for (const name of allNames()) {
      if (name === META) continue;
      const v = read(name, undefined);
      if (corrupt.has(name) || v === undefined) { skipped.push(name); continue; }
      data[name] = v;
    }
    const meta = read(META, {}) || {};
    return {
      payload: { app: 'LifeOS', schemaVersion: meta.schemaVersion || SCHEMA_VERSION, exportedAt: now(), data },
      skipped
    };
  }

  function markExported() {
    const meta = read(META, {}) || {};
    meta.lastExportAt = now();
    return write(META, meta);
  }

  function validateImport(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj) || obj.app !== 'LifeOS') {
      return { ok: false, error: 'This is not a LifeOS backup file.' };
    }
    if (!Number.isInteger(obj.schemaVersion) || obj.schemaVersion < 1) {
      return { ok: false, error: 'The backup has no valid version number.' };
    }
    if (obj.schemaVersion > SCHEMA_VERSION) {
      return { ok: false, error: 'This backup was made by a newer version of LifeOS. Update the app first.' };
    }
    if (!obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) {
      return { ok: false, error: 'The backup contains no data section.' };
    }
    const summary = [];
    for (const [name, value] of Object.entries(obj.data)) {
      if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(name) || name === META) {
        return { ok: false, error: 'The backup contains an invalid section name: ' + name };
      }
      if (value === null || typeof value !== 'object') {
        return { ok: false, error: 'The section "' + name + '" has an invalid format.' };
      }
      summary.push({ name, count: Array.isArray(value) ? value.length : 1 });
    }
    return { ok: true, summary };
  }

  // Replaces ALL data on this device. Rolls back automatically if anything fails.
  function importAll(obj) {
    const check = validateImport(obj);
    if (!check.ok) return check;

    const snapshot = {};
    allNames().forEach((n) => { snapshot[n] = localStorage.getItem(PREFIX + n); });

    try {
      allNames().forEach((n) => localStorage.removeItem(PREFIX + n));
      for (const [name, value] of Object.entries(obj.data)) {
        localStorage.setItem(PREFIX + name, JSON.stringify(value));
      }
      const t = now();
      localStorage.setItem(PREFIX + META, JSON.stringify({
        schemaVersion: obj.schemaVersion, createdAt: t, lastExportAt: t, lastChangeAt: null
      }));
      corrupt.clear();
      readOnly = false;
      migrate();
      emit('change', { name: '*' });
      return { ok: true, summary: check.summary };
    } catch (e) {
      allNames().forEach((n) => localStorage.removeItem(PREFIX + n));
      Object.entries(snapshot).forEach(([n, raw]) => { if (raw !== null) localStorage.setItem(PREFIX + n, raw); });
      corrupt.clear();
      readOnly = false;
      migrate();
      return { ok: false, error: 'Import failed. Your previous data was restored.' };
    }
  }

  function backupStatus() {
    const m = read(META, {}) || {};
    const last = m.lastExportAt ? new Date(m.lastExportAt) : null;
    const daysSince = last ? Math.floor((Date.now() - last.getTime()) / 86400000) : null;
    const hasUnbackedChanges = !!(m.lastChangeAt && (!m.lastExportAt || m.lastChangeAt > m.lastExportAt));
    return {
      lastExportAt: m.lastExportAt || null,
      daysSince,
      hasUnbackedChanges,
      overdue: hasUnbackedChanges && (daysSince === null || daysSince >= 7)
    };
  }

  /* ---------- persistent storage (stops iOS/Safari clearing data) ---------- */
  async function requestPersist() {
    try {
      if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
    } catch (e) { /* ignore */ }
    return null;
  }

  function init() {
    migrate();
    requestPersist();
  }

  return {
    SCHEMA_VERSION, TIMEZONE, CURRENCY,
    init, on, uid, now, todayKey, money,
    list, get, add, update, remove, clear,
    settings, saveSettings,
    exportAll, validateImport, importAll, markExported, backupStatus,
    requestPersist,
    isReadOnly: () => readOnly,
    corruptNames: () => Array.from(corrupt)
  };
})();