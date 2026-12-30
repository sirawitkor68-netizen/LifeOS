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

  /* ---------- habits ---------- */
  function habits(n) {
    const ds = days(n);
    const total = Habits.LIST.length;
    const known = new Set(Habits.LIST.map((x) => x.id));
    const recs = new Map();
    Store.list('habits').forEach((r) => {
      if (!isDay(r.date) || recs.has(r.date)) return;
      const ids = Array.isArray(r.done) ? r.done.filter((x) => known.has(x)) : [];
      if (ids.length) recs.set(r.date, ids);
    });
    const ticks = ds.map((d) => (recs.has(d) ? recs.get(d).length : 0));
    const values = ds.map((d, i) => (recs.has(d) ? Math.round((ticks[i] / total) * 100) : null));
    const today = Store.todayKey();
    const finished = ds.filter((d) => d !== today && recs.has(d));
    return {
      dates: ds, values, ticks, total,
      tickedDays: ds.filter((d) => recs.has(d)).length,
      counted: finished.length,
      avg: finished.length ? Math.round(mean(finished.map((d) => (recs.get(d).length / total) * 100))) : 0,
      perfect: ds.filter((d) => recs.has(d) && recs.get(d).length === total).length,
      rows: Habits.LIST.map((habit) => ({ habit, count: ds.filter((d) => recs.has(d) && recs.get(d).includes(habit.id)).length }))
    };
  }

  /* ---------- wake-up ---------- */
  function wake(n) {
    const ds = days(n);
    const recs = new Map();
    Store.list('wake').forEach((r) => { if (isDay(r.date) && Wake.validTime(r.time) && !recs.has(r.date)) recs.set(r.date, r); });
    const mins = ds.map((d) => (recs.has(d) ? Wake.toMin(recs.get(d).time) : null));
    const hits = ds.map((d) => (recs.has(d) ? Wake.isHit(recs.get(d)) : null));
    const pts = mins.filter((m) => m !== null);
    const c = Wake.config();
    return {
      dates: ds, mins, hits, count: pts.length,
      avg: pts.length ? Math.round(mean(pts)) : 0,
      earliest: pts.length ? Math.min(...pts) : 0,
      hitCount: hits.filter((x) => x === true).length,
      target: Wake.toMin(c.target), goal: Wake.toMin(c.goal)
    };
  }

  /* ---------- money (per day, or per week for 90 days) ---------- */
  function money(n) {
    const weekly = n > 31;
    const nb = weekly ? 13 : n;
    const t = Store.todayKey();
    const buckets = [];
    for (let i = nb - 1; i >= 0; i--) {
      const to = Quests.addDays(t, -i * (weekly ? 7 : 1));
      buckets.push({ from: weekly ? Quests.addDays(to, -6) : to, to });
    }
    const from = buckets[0].from;
    const exps = Money.all().filter((r) => isDay(r.date) && r.date >= from && r.date <= t);
    const values = buckets.map((b) => {
      const xs = exps.filter((r) => r.date >= b.from && r.date <= b.to);
      return xs.length ? Money.sum(xs) : null;
    });
    const firsts = Money.all().map((r) => r.date).filter(isDay).sort();
    const start = firsts.length && firsts[0] > from ? firsts[0] : from;
    const span = Math.round((Date.parse(t + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) / 86400000) + 1;
    const total = Money.sum(exps);
    return {
      weekly, buckets, values, total, count: exps.length, span,
      avgDay: exps.length ? Math.round(total / Math.max(1, span)) : 0,
      income: Money.sum(MoneyPlan.incomes().filter((r) => isDay(r.date) && r.date >= from && r.date <= t)),
      cats: Money.byCategory(exps).slice(0, 3)
    };
  }

  /* ---------- meds and vitamins ---------- */
  function meds(n) {
    const ds = days(n);
    const today = Store.todayKey();
    const items = Meds.all();
    const per = ds.map((d) => {
      const sched = Meds.scheduledOn(d);
      const got = Meds.takenIds(d);
      return { date: d, sched, done: sched.filter((x) => got.includes(x.id)).length };
    });
    const finished = per.filter((p) => p.sched.length && p.date !== today);
    return {
      items: items.length, dates: ds,
      values: per.map((p) => (p.sched.length ? Math.round((p.done / p.sched.length) * 100) : null)),
      done: per.map((p) => p.done), total: per.map((p) => p.sched.length),
      scheduledDays: per.filter((p) => p.sched.length).length,
      counted: finished.length,
      allDays: finished.filter((p) => p.done === p.sched.length).length,
      missDays: finished.filter((p) => p.done < p.sched.length).length,
      rows: items.map((x) => {
        const mine = finished.filter((p) => p.sched.some((s) => s.id === x.id));
        const taken = mine.filter((p) => Meds.takenIds(p.date).includes(x.id)).length;
        return { item: x, sched: mine.length, taken };
      }).filter((r) => r.sched > 0)
    };
  }

  return { RANGES, calories, weight, bodyFat, habits, wake, money, meds };
})();
