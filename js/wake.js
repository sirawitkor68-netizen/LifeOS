/* LifeOS wake.js: wake-up log and target logic. No screens here.
   Collection "wake": one record per date { date, time: "HH:MM", target: "HH:MM" }.
   Setting "wake": { target, goal, step, since, pausedFrom, pausedUntil }.
   The target only moves when you say Yes. It never moves on its own. */
window.Wake = (() => {
  'use strict';

  const COL = 'wake';
  const DEFAULTS = { target: '10:30', goal: '07:00', step: 15, since: '', pausedFrom: '', pausedUntil: '' };
  const NEED = 5;   // hits needed in the last 7 days before we offer a new target

  const today = () => Store.todayKey();
  const validTime = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  const validDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const toMin = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const fromMin = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

  function addDays(key, n) {
    const p = key.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
  }
  function dayLabel(key) {
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
      .format(new Date(key + 'T12:00:00Z'));
  }
  // Current time in Bangkok as "HH:MM"
  function nowTime() {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: Store.TIMEZONE, hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(new Date());
    const get = (t) => (parts.find((p) => p.type === t) || {}).value || '0';
    return String(Number(get('hour')) % 24).padStart(2, '0') + ':' + String(Number(get('minute'))).padStart(2, '0');
  }

  /* ---------- settings ---------- */
  function config() {
    const s = Store.settings().wake;
    const c = { ...DEFAULTS, ...(s && typeof s === 'object' ? s : {}) };
    if (!validTime(c.target)) c.target = DEFAULTS.target;
    if (!validTime(c.goal)) c.goal = DEFAULTS.goal;
    if (!Number.isInteger(c.step) || c.step < 5 || c.step > 60) c.step = DEFAULTS.step;
    ['since', 'pausedFrom', 'pausedUntil'].forEach((k) => { if (!validDay(c[k])) c[k] = ''; });
    return c;
  }
  // Always writes the complete object (Store merges only the top level).
  const saveConfig = (patch) => Store.saveSettings({ wake: { ...config(), ...patch } });

  /* ---------- log ---------- */
  const forDate = (date) => Store.list(COL).find((r) => r.date === date) || null;

  // Saves (or edits) today's wake-up time. Returns the record, or null if it could not save.
  function logToday(time) {
    if (!validTime(time)) return null;
    const cur = forDate(today());
    if (cur) return Store.update(COL, cur.id, { time });
    return Store.add(COL, { date: today(), time, target: config().target });
  }

  // A hit = up at or before the target that was in force when it was logged.
  function isHit(r) {
    if (!r || !validTime(r.time)) return false;
    const t = validTime(r.target) ? r.target : config().target;
    return toMin(r.time) <= toMin(t);
  }

  /* ---------- pause ---------- */
  const isPausedOn = (date, c) => !!c.pausedFrom && !!c.pausedUntil && date >= c.pausedFrom && date <= c.pausedUntil;
  const paused = () => isPausedOn(today(), config());
  const pause = () => saveConfig({ pausedFrom: today(), pausedUntil: addDays(today(), 6) });
  const resume = () => saveConfig({ pausedUntil: addDays(today(), -1) });

  // Days before this date do not count (after a target change or a pause).
  function countedSince(c) {
    let s = c.since || '';
    if (c.pausedUntil) {
      const after = addDays(c.pausedUntil, 1);
      if (after > s) s = after;
    }
    return s;
  }

  /* ---------- the last 7 days, oldest first ---------- */
  function week() {
    const c = config();
    const t = today();
    const since = countedSince(c);
    const recs = new Map(Store.list(COL).map((r) => [r.date, r]));
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const date = addDays(t, -i);
      const rec = recs.get(date) || null;
      out.push({ date, rec, hit: isHit(rec), paused: isPausedOn(date, c), counted: !since || date >= since });
    }
    return out;
  }
  const hitCount = () => week().filter((d) => d.counted && !d.paused && d.hit).length;

  /* ---------- offer a new target (never automatic) ---------- */
  function proposal() {
    const c = config();
    if (isPausedOn(today(), c)) return null;
    const cur = toMin(c.target);
    const goal = toMin(c.goal);
    if (cur <= goal) return null;
    if (hitCount() < NEED) return null;
    return fromMin(Math.max(goal, cur - c.step));
  }
  // Both answers restart the count from tomorrow, so the question never nags.
  function acceptMove() {
    const next = proposal();
    if (!next) return false;
    return !!saveConfig({ target: next, since: addDays(today(), 1) });
  }
  const declineMove = () => !!saveConfig({ since: addDays(today(), 1) });

  return {
    today, nowTime, validTime, toMin, fromMin, dayLabel,
    config, forDate, logToday, isHit, week, hitCount,
    paused, pause, resume, proposal, acceptMove, declineMove
  };
})();
