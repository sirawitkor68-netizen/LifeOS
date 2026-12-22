/* LifeOS body.js: weigh-ins and body fat readings. No screens here.
   Collection "body": one record per date { date, weight (kg), fat (% or 0), method }.
   Body fat from different methods can differ by several points, so trends only compare
   readings that share the method of your most recent reading. */
window.Body = (() => {
  'use strict';

  const COL = 'body';
  const METHODS = [
    { id: 'scale', label: 'Scale' },
    { id: 'calipers', label: 'Calipers' },
    { id: 'scan', label: 'Scan' },
    { id: 'estimate', label: 'Estimate' }
  ];
  const MIN_W = 25;
  const MAX_W = 300;
  const MIN_F = 3;
  const MAX_F = 60;

  const today = () => Store.todayKey();
  const methodLabel = (id) => (METHODS.find((m) => m.id === id) || { label: '' }).label;

  function addDays(key, n) {
    const p = key.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
  }
  function dayDiff(a, b) {
    return Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
  }
  function dayLabel(key, withYear) {
    const o = { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' };
    if (withYear) { delete o.weekday; o.year = 'numeric'; }
    return new Intl.DateTimeFormat('en-GB', o).format(new Date(key + 'T12:00:00Z'));
  }
  const validDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
    && !Number.isNaN(Date.parse(s + 'T12:00:00Z'));

  // One decimal number between min and max, or null. A comma counts as a decimal point.
  function num1(v, min, max) {
    const s = String(v == null ? '' : v).trim().replace(',', '.');
    if (s === '') return null;
    const n = Number(s);
    if (!Number.isFinite(n)) return null;
    const r = Math.round(n * 10) / 10;
    return r >= min && r <= max ? r : null;
  }

  // f: { date, weight, fat, method } as typed.
  function parse(f) {
    const date = String(f.date || today());
    if (!validDay(date) || date < '2000-01-01') return { ok: false, error: 'Please pick a valid date.' };
    if (date > today()) return { ok: false, error: 'The date cannot be in the future.' };
    const weight = num1(f.weight, MIN_W, MAX_W);
    if (weight === null) return { ok: false, error: 'Enter your weight in kg, from ' + MIN_W + ' to ' + MAX_W + '.' };
    let fat = 0;
    if (String(f.fat == null ? '' : f.fat).trim() !== '') {
      fat = num1(f.fat, MIN_F, MAX_F);
      if (fat === null) return { ok: false, error: 'Body fat must be from ' + MIN_F + ' to ' + MAX_F + ' %.' };
    }
    const method = fat > 0 && METHODS.some((m) => m.id === f.method) ? f.method : '';
    return { ok: true, data: { date, weight, fat, method } };
  }

  // Newest first.
  const list = () => Store.list(COL)
    .filter((r) => validDay(r.date) && Number.isFinite(Number(r.weight)))
    .map((r) => ({ ...r, weight: Number(r.weight), fat: Number(r.fat) || 0 }))
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt).localeCompare(String(a.createdAt)));
  const latest = () => list()[0] || null;
  function daysSince() {
    const l = latest();
    return l ? dayDiff(today(), l.date) : null;
  }

  // Saves a day. editId: the entry being edited, or ''. A new entry on a day that
  // already has one edits that day instead.
  function save(f, editId) {
    const p = parse(f);
    if (!p.ok) return p;
    const clash = list().find((r) => r.date === p.data.date && r.id !== editId);
    let rec;
    if (editId) {
      if (clash) return { ok: false, error: 'You already have an entry for that day. Edit that one instead.' };
      rec = Store.update(COL, editId, p.data);
    } else if (clash) {
      rec = Store.update(COL, clash.id, p.data);
    } else {
      rec = Store.add(COL, p.data);
    }
    if (!rec) return { ok: false, error: 'Could not save. Check Settings for storage problems.' };
    return { ok: true, updated: !!clash && !editId };
  }
  const remove = (id) => Store.remove(COL, id);

  function windowAvg(from, to) {
    const rs = list().filter((r) => r.date >= from && r.date <= to);
    return rs.length ? { avg: rs.reduce((n, r) => n + r.weight, 0) / rs.length, n: rs.length } : null;
  }

  // Weight trend. Daily weight bounces, so the 7-day average is the headline.
  function trend() {
    const all = list();
    if (!all.length) return null;
    const t = today();
    const now = windowAvg(addDays(t, -6), t);
    const before = windowAvg(addDays(t, -13), addDays(t, -7));
    const first = all[all.length - 1];
    return {
      latest: all[0], first, count: all.length, now, before,
      weekChange: now && before ? now.avg - before.avg : null,
      sinceFirst: all.length >= 2 ? (now ? now.avg : all[0].weight) - first.weight : null
    };
  }

  // Body fat trend using only readings with the same method as the most recent reading.
  function fatTrend() {
    const withFat = list().filter((r) => r.fat > 0);
    if (!withFat.length) return null;
    const method = withFat[0].method;
    const same = withFat.filter((r) => r.method === method);
    return {
      latest: same[0], method, count: same.length, first: same[same.length - 1],
      change: same.length >= 2 ? same[0].fat - same[same.length - 1].fat : null,
      otherMethods: withFat.length > same.length
    };
  }

  return {
    METHODS, today, dayLabel, methodLabel,
    parse, save, remove, list, latest, daysSince, trend, fatTrend
  };
})();
