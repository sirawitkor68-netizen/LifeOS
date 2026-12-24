/* LifeOS progress.js: numbers for the Progress Board. No screens here. Nothing is stored.
   Days with no data are null (a gap), never zero. */
window.Progress = (() => {
  'use strict';

  const RANGES = [{ id: 7, label: '7 days' }, { id: 30, label: '30 days' }, { id: 90, label: '90 days' }];
  const round1 = (n) => Math.round(n * 10) / 10;
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

  // The day a record belongs to: its date, or the day it was created (in your time zone).
  function dayOf(r) {
    if (isDay(r.date)) return r.date;
    const d = new Date(r.createdAt || '');
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-CA', { timeZone: Store.TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  }

  // The last n days, oldest first, today last.
  function days(n) {
    const t = Store.todayKey();
    const out = [];
    for (let i = n - 1; i >= 0; i--) out.push(Quests.addDays(t, -i));
    return out;
  }

  // Goal numbers from the fat-loss plan, if one is running.
  function planGoal() {
    const c = FatLoss.config();
    if (!c.active) return { fat: 0, weight: 0 };
    const w = c.startWeight > 0 && c.startFat > 0 ? (c.startWeight * (1 - c.startFat / 100)) / (1 - c.goal / 100) : 0;
    return { fat: c.goal, weight: w > 0 ? round1(w) : 0 };
  }

  /* ---------- calories ---------- */
  function calories(n) {
    const ds = days(n);
    const t = Number(Eat.config().target);
    const target = t > 0 ? t : 0;
    const sums = new Map();
    Store.list('food').forEach((r) => {
      const d = dayOf(r);
      const k = Number(r.kcal);
      if (!d || !Number.isFinite(k)) return;
      sums.set(d, (sums.get(d) || 0) + k);
    });
    const values = ds.map((d) => (sums.has(d) ? Math.round(sums.get(d)) : null));
    const today = Store.todayKey();
    const done = values.filter((v, i) => v !== null && ds[i] !== today);   // finished days only
    return {
      dates: ds, values, target,
      logged: values.filter((v) => v !== null).length,
      counted: done.length,
      avg: done.length ? Math.round(mean(done)) : 0,
      under: target ? done.filter((v) => v <= target).length : 0
    };
  }

  /* ---------- weight ---------- */
  function weight(n) {
    const ds = days(n);
    const all = Body.list().slice().reverse();   // oldest first
    const byDay = new Map();
    all.forEach((r) => { if (!byDay.has(r.date)) byDay.set(r.date, []); byDay.get(r.date).push(r.weight); });
    const raw = ds.map((d) => (byDay.has(d) ? round1(mean(byDay.get(d))) : null));
    // 7-day average ending on each day (null if no weigh-in in those 7 days)
    const avg = ds.map((d) => {
      const from = Quests.addDays(d, -6);
      const xs = all.filter((r) => r.date >= from && r.date <= d).map((r) => r.weight);
      return xs.length ? round1(mean(xs)) : null;
    });
    const avgs = avg.filter((v) => v !== null);
    const weighIns = raw.filter((v) => v !== null).length;
    return {
      dates: ds, raw, avg, weighIns,
      last: avgs.length ? avgs[avgs.length - 1] : null,
      change: avgs.length >= 2 && weighIns >= 2 ? avgs[avgs.length - 1] - avgs[0] : null,
      goal: planGoal().weight,
      latest: Body.latest()
    };
  }

  /* ---------- body fat (same method as your latest reading only) ---------- */
  function bodyFat(n) {
    const ft = Body.fatTrend();
    if (!ft) return null;
    const ds = days(n);
    const withFat = Body.list().filter((r) => r.fat > 0);
    const same = withFat.filter((r) => r.method === ft.method);
    const byDay = new Map();
    same.forEach((r) => { if (!byDay.has(r.date)) byDay.set(r.date, r.fat); });
    const values = ds.map((d) => (byDay.has(d) ? byDay.get(d) : null));
    const pts = values.filter((v) => v !== null);
    return {
      dates: ds, values, method: ft.method, count: pts.length,
      last: pts.length ? pts[pts.length - 1] : null,
      change: pts.length >= 2 ? pts[pts.length - 1] - pts[0] : null,
      hidden: withFat.length - same.length,
      goal: planGoal().fat, latest: ft.latest
    };
  }

  return { RANGES, calories, weight, bodyFat };
})();
