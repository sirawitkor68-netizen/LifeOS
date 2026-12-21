/* LifeOS habits.js: daily habit ticks. No screens here.
   Collection "habits": one record per date { date, done: ["gym", "read"] }.
   The 4 habits are fixed for now. Records store the habit id, so a rename later keeps history. */
window.Habits = (() => {
  'use strict';

  const COL = 'habits';
  const LIST = [
    { id: 'gym', emoji: '💪', label: 'Gym' },
    { id: 'read', emoji: '📖', label: 'Read' },
    { id: 'healthy', emoji: '🥗', label: 'Ate healthy' },
    { id: 'main', emoji: '🎯', label: 'Main Quest' }
  ];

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

  const idsOf = (rec) => (rec && Array.isArray(rec.done) ? rec.done.filter((x) => typeof x === 'string') : []);
  const forDate = (date) => Store.list(COL).find((r) => r.date === date) || null;
  const isDone = (id, date) => idsOf(forDate(date)).includes(id);

  // Ticks or un-ticks one habit on one day. Returns the record, or null if it could not save.
  function toggle(id, date) {
    if (!LIST.some((x) => x.id === id)) return null;
    if (typeof date !== 'string' || date > today()) return null;
    const rec = forDate(date);
    const cur = idsOf(rec);
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    if (rec) return Store.update(COL, rec.id, { done: next });
    return Store.add(COL, { date, done: next });
  }

  // The last 7 days, oldest first, today last.
  function grid() {
    const t = today();
    const byDate = new Map();
    Store.list(COL).forEach((r) => { if (!byDate.has(r.date)) byDate.set(r.date, idsOf(r)); });
    const dates = [];
    for (let i = 6; i >= 0; i--) dates.push(addDays(t, -i));
    const rows = LIST.map((habit) => {
      const days = dates.map((date) => ({ date, done: (byDate.get(date) || []).includes(habit.id) }));
      return { habit, days, count: days.filter((d) => d.done).length };
    });
    return { dates, rows };
  }

  const allDoneToday = () => grid().rows.every((r) => r.days[6].done);

  return { LIST, today, dayLabel, dayLetter, isDone, toggle, grid, allDoneToday };
})();
