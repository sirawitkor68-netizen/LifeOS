/* LifeOS life-stats.js: numbers for the whole-app Stats screen. No screens here. Nothing is stored. */
window.LifeStats = (() => {
  'use strict';

  const PALETTE = ['#FF8FB5', '#5BB8FF', '#FFD23F', '#4BD27A', '#B28CFF', '#FF9A3D'];
  const PERIODS = [
    { id: 7, label: '7 days', n: 7, step: 1 },
    { id: 30, label: '30 days', n: 30, step: 1 },
    { id: 90, label: '13 weeks', n: 13, step: 7 }
  ];
  const TYPES = { study: ['📚', 'Study'], learn: ['🧠', 'Learn'], admin: ['📄', 'Admin / Docs'], personal: ['🙂', 'Personal'] };
  const STATUS = [['active', '⚔️', 'Active'], ['idea', '💡', 'Ideas'], ['finished', '🏆', 'Finished'], ['paused', '⏸️', 'Paused'], ['ended', '🍂', 'Ended']];
  const SLOTS = [['🌅', 'Morning'], ['☀️', 'Afternoon'], ['🌆', 'Evening'], ['🌙', 'Night']];

  const round1 = (n) => Math.round(n * 10) / 10;
  const list = (name) => Store.list(name).filter(Boolean);
  const tz = () => Store.settings().timezone || 'Asia/Bangkok';

  function fmtIn(ts, opts) {
    const d = new Date(ts);
    if (isNaN(d.getTime())) return null;
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: tz(), ...opts }).format(d);
    } catch (e) {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', ...opts }).format(d);
    }
  }
  function dayOf(ts) {
    if (!ts) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(ts))) return String(ts);
    return fmtIn(ts, { year: 'numeric', month: '2-digit', day: '2-digit' }) || '';
  }
  function hourOf(ts) {
    if (!ts) return -1;
    const n = Number(fmtIn(ts, { hour: '2-digit', hourCycle: 'h23' }));
    return Number.isFinite(n) ? n % 24 : -1;
  }
  const focusDate = (f) => f.date || dayOf(f.startedAt);

  /* ---------- periods ---------- */
  const period = (pid) => PERIODS.find((p) => p.id === pid) || PERIODS[1];

  function buckets(pid) {
    const p = period(pid);
    const today = Store.todayKey();
    const out = [];
    for (let i = p.n - 1; i >= 0; i--) {
      const to = Quests.addDays(today, -i * p.step);
      out.push({ from: Quests.addDays(to, -(p.step - 1)), to, cur: i === 0 });
    }
    return out;
  }
  function range(pid) {
    const b = buckets(pid);
    return { from: b[0].from, to: b[b.length - 1].to };
  }
  function prevRange(pid) {
    const r = range(pid);
    const p = period(pid);
    return { from: Quests.addDays(r.from, -p.n * p.step), to: Quests.addDays(r.from, -1) };
  }
  const inRange = (d, r) => !!d && d >= r.from && d <= r.to;

  /* ---------- records in a range ---------- */
  const focusIn = (r) => list('focus').filter((f) => inRange(focusDate(f), r));
  const tasksDone = (r) => list('tasks').filter((t) => t.status === 'done' && inRange(dayOf(t.doneAt), r));
  const milestonesDone = (r) => list('quests').flatMap((q) => (q.milestones || []).filter((m) => m.done && inRange(dayOf(m.doneAt), r)));
  const finishedQuests = (r) => list('quests').filter((q) => q.status === 'finished' && inRange(dayOf(q.finishedAt), r));
  const checkins = (r) => list('days').filter((d) => d.checkin && inRange(d.date, r));

  function summary(r) {
    const f = focusIn(r);
    const cs = checkins(r);
    const avg = (k) => {
      const x = cs.filter((d) => Number(d.checkin[k]) > 0);
      return x.length ? round1(x.reduce((n, d) => n + Number(d.checkin[k]), 0) / x.length) : 0;
    };
    return {
      minutes: f.reduce((n, x) => n + (Number(x.minutes) || 0), 0),
      sessions: f.length,
      tasks: tasksDone(r).length,
      milestones: milestonesDone(r).length,
      finished: finishedQuests(r).length,
      checkins: cs.length,
      mood: avg('mood'),
      energy: avg('energy')
    };
  }

  /* ---------- series (one value per bucket) ---------- */
  function fill(bs, items) {
    const vals = bs.map(() => 0);
    items.forEach((it) => {
      const i = bs.findIndex((b) => it.date >= b.from && it.date <= b.to);
      if (i >= 0) vals[i] += it.value;
    });
    return vals;
  }
  const focusSeries = (bs) => fill(bs, list('focus').map((f) => ({ date: focusDate(f), value: Number(f.minutes) || 0 })));
  const taskSeries = (bs) => fill(bs, list('tasks').filter((t) => t.status === 'done' && t.doneAt).map((t) => ({ date: dayOf(t.doneAt), value: 1 })));
  function moodSeries(bs) {
    const cs = list('days').filter((d) => d.checkin && d.date);
    const mk = (k) => bs.map((b) => {
      const x = cs.filter((d) => d.date >= b.from && d.date <= b.to && Number(d.checkin[k]) > 0);
      return x.length ? round1(x.reduce((n, d) => n + Number(d.checkin[k]), 0) / x.length) : 0;
    });
    return { mood: mk('mood'), energy: mk('energy') };
  }

  /* ---------- active days and streaks ---------- */
  function activeDates() {
    const s = new Set();
    list('focus').forEach((f) => s.add(focusDate(f)));
    list('tasks').forEach((t) => { if (t.status === 'done' && t.doneAt) s.add(dayOf(t.doneAt)); });
    list('quests').forEach((q) => {
      (q.milestones || []).forEach((m) => { if (m.done && m.doneAt) s.add(dayOf(m.doneAt)); });
      (q.log || []).forEach((l) => s.add(dayOf(l.at)));
      if (q.finishedAt) s.add(dayOf(q.finishedAt));
    });
    s.delete('');
    return s;
  }
  function activeIn(r) {
    const p = [...activeDates()].filter((d) => inRange(d, r)).length;
    const days = Math.round((Date.parse(r.to + 'T00:00:00Z') - Date.parse(r.from + 'T00:00:00Z')) / 86400000) + 1;
    return { count: p, days };
  }
  function streaks() {
    const set = activeDates();
    let d = Store.todayKey();
    if (!set.has(d)) d = Quests.addDays(d, -1);
    let current = 0;
    while (set.has(d)) { current += 1; d = Quests.addDays(d, -1); }
    let best = 0;
    let run = 0;
    let prev = '';
    [...set].sort().forEach((x) => {
      run = prev && Quests.addDays(prev, 1) === x ? run + 1 : 1;
      if (run > best) best = run;
      prev = x;
    });
    return { current, best };
  }

  /* ---------- parts for pie charts ---------- */
  // rows: [{ emoji, name, total }]. Top 5, the rest grouped as "Everything else".
  function toParts(rows) {
    const clean = rows.filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
    const sum = clean.reduce((n, r) => n + r.total, 0);
    const parts = clean.slice(0, 5).map((r, i) => ({ ...r, color: PALETTE[i] }));
    const rest = clean.slice(5);
    if (rest.length) parts.push({ emoji: '📦', name: 'Everything else', total: rest.reduce((n, r) => n + r.total, 0), color: PALETTE[5] });
    parts.forEach((p) => { p.pct = sum ? (p.total / sum) * 100 : 0; });
    return parts;
  }

  function focusByTitle(r) {
    const map = new Map();
    focusIn(r).forEach((f) => {
      const k = String(f.title || 'Free focus').slice(0, 24);
      map.set(k, (map.get(k) || 0) + (Number(f.minutes) || 0));
    });
    return toParts([...map.entries()].map(([name, total]) => ({ emoji: '🎯', name, total })));
  }
  function focusByTime(r) {
    const t = [0, 0, 0, 0];
    focusIn(r).forEach((f) => {
      const hr = hourOf(f.startedAt);
      if (hr < 0) return;
      const i = hr >= 5 && hr < 12 ? 0 : hr >= 12 && hr < 17 ? 1 : hr >= 17 && hr < 22 ? 2 : 3;
      t[i] += Number(f.minutes) || 0;
    });
    return toParts(SLOTS.map((s, i) => ({ emoji: s[0], name: s[1], total: t[i] })));
  }
  function tasksByType(r) {
    const map = {};
    tasksDone(r).forEach((t) => { map[t.type] = (map[t.type] || 0) + 1; });
    return toParts(Object.keys(map).map((k) => ({ emoji: (TYPES[k] || ['✅'])[0], name: (TYPES[k] || ['', k])[1], total: map[k] })));
  }
  function questsByStatus() {
    const qs = list('quests');
    return toParts(STATUS.map((s) => ({ emoji: s[1], name: s[2], total: qs.filter((q) => q.status === s[0]).length })));
  }

  function activeProgress() {
    return Quests.byStatus('active').map((q) => {
      const ms = q.milestones || [];
      if (ms.length) {
        const n = ms.filter((m) => m.done).length;
        return { id: q.id, title: q.title, ratio: n / ms.length, text: n + ' of ' + ms.length + ' milestones' };
      }
      if (q.book && q.book.totalPages > 0) {
        const c = q.book.currentPage || 0;
        return { id: q.id, title: q.title, ratio: Math.min(1, c / q.book.totalPages), text: c + ' of ' + q.book.totalPages + ' pages' };
      }
      return { id: q.id, title: q.title, ratio: null, text: 'No milestones yet' };
    });
  }

  return {
    PERIODS, buckets, range, prevRange, summary, activeIn, streaks,
    focusSeries, taskSeries, moodSeries,
    focusByTitle, focusByTime, tasksByType, questsByStatus, activeProgress
  };
})();