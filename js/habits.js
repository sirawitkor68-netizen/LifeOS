/* LifeOS habits.js: daily habit ticks and the habit list. No screens here.
   Collection "habits": one record per date { date, done: ["gym", "read"] }. Records store the habit id.
   The list lives in setting "habitList": [{ id, emoji, label, hidden }]. Until you edit it, the 4 starting habits are used.
   Hidden habits keep their history. Deleted habits are dropped from the list (old ticks stay in storage, unused). */
window.Habits = (() => {
  'use strict';

  const COL = 'habits';
  const MAX = 12;
  const SAVE_ERROR = 'Could not save. Check Settings for storage problems.';
  const DEFAULTS = [
    { id: 'gym', emoji: '💪', label: 'Gym' },
    { id: 'read', emoji: '📖', label: 'Read' },
    { id: 'healthy', emoji: '🥗', label: 'Ate healthy' },
    { id: 'main', emoji: '🎯', label: 'Main Quest' }
  ];
  const fail = (error) => ({ ok: false, error });

  const today = () => Store.todayKey();

  function addDays(key, n) {
    const p = key.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
  }
  function dayLabel(key) {
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
      .format(new Date(key + 'T12:00:00Z'));
  }
  function dayLetter(key) {
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'narrow' })
      .format(new Date(key + 'T12:00:00Z'));
  }

  /* ---------- the list ---------- */
  const valid = (x) => x && typeof x.id === 'string' && x.id && typeof x.label === 'string' && x.label.trim();
  function all() {
    const s = Store.settings().habitList;
    if (!Array.isArray(s)) return DEFAULTS.map((x) => ({ ...x, hidden: false }));
    return s.filter(valid).map((x) => ({ id: x.id, emoji: x.emoji || '⭐', label: String(x.label).trim().slice(0, 20), hidden: !!x.hidden }));
  }
  const list = () => all().filter((x) => !x.hidden);
  const save = (arr) => (Store.saveSettings({ habitList: arr }) ? { ok: true } : fail(SAVE_ERROR));

  function cleanName(label) {
    const n = String(label || '').trim().slice(0, 20);
    return n || null;
  }
  function add(emoji, label) {
    const n = cleanName(label);
    if (!n) return fail('Give the habit a name.');
    const cur = all();
    if (cur.length >= MAX) return fail('That is plenty of habits (' + MAX + '). Hide or delete one first.');
    if (cur.some((x) => x.label.toLowerCase() === n.toLowerCase())) return fail('You already have a habit called ' + n + '.');
    return save([...cur, { id: 'h-' + Store.uid().slice(0, 8), emoji: emoji || '⭐', label: n, hidden: false }]);
  }
  function update(id, patch) {
    const cur = all();
    const i = cur.findIndex((x) => x.id === id);
    if (i < 0) return fail('Habit not found.');
    const n = cleanName(patch.label);
    if (!n) return fail('Give the habit a name.');
    if (cur.some((x, j) => j !== i && x.label.toLowerCase() === n.toLowerCase())) return fail('You already have a habit called ' + n + '.');
    cur[i] = { ...cur[i], emoji: patch.emoji || cur[i].emoji, label: n };
    return save(cur);
  }
  function setHidden(id, hidden) {
    const cur = all();
    const i = cur.findIndex((x) => x.id === id);
    if (i < 0) return fail('Habit not found.');
    cur[i] = { ...cur[i], hidden: !!hidden };
    return save(cur);
  }
  function remove(id) {
    const cur = all();
    if (!cur.some((x) => x.id === id)) return fail('Habit not found.');
    return save(cur.filter((x) => x.id !== id));
  }
  function move(id, delta) {
    const cur = all();
    const i = cur.findIndex((x) => x.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= cur.length) return { ok: true };
    [cur[i], cur[j]] = [cur[j], cur[i]];
    return save(cur);
  }

  /* ---------- ticks ---------- */
  const idsOf = (rec) => (rec && Array.isArray(rec.done) ? rec.done.filter((x) => typeof x === 'string') : []);
  const forDate = (date) => Store.list(COL).find((r) => r.date === date) || null;
  const isDone = (id, date) => idsOf(forDate(date)).includes(id);

  // Ticks or un-ticks one habit on one day. Returns the record, or null if it could not save.
  function toggle(id, date) {
    if (!all().some((x) => x.id === id)) return null;
    if (typeof date !== 'string' || date > today()) return null;
    const rec = forDate(date);
    const cur = idsOf(rec);
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    if (rec) return Store.update(COL, rec.id, { done: next });
    return Store.add(COL, { date, done: next });
  }

  // The last 7 days, oldest first, today last. Only habits that are shown.
  function grid() {
    const t = today();
    const byDate = new Map();
    Store.list(COL).forEach((r) => { if (!byDate.has(r.date)) byDate.set(r.date, idsOf(r)); });
    const dates = [];
    for (let i = 6; i >= 0; i--) dates.push(addDays(t, -i));
    const rows = list().map((habit) => {
      const days = dates.map((date) => ({ date, done: (byDate.get(date) || []).includes(habit.id) }));
      return { habit, days, count: days.filter((d) => d.done).length };
    });
    return { dates, rows };
  }

  const allDoneToday = () => {
    const rows = grid().rows;
    return rows.length > 0 && rows.every((r) => r.days[6].done);
  };

  return {
    get LIST() { return list(); },
    MAX, all, list, add, update, setHidden, remove, move,
    today, dayLabel, dayLetter, isDone, toggle, grid, allDoneToday
  };
})();
