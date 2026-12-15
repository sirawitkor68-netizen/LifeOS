/* LifeOS money-stats.js: numbers for the charts. No screens here. Nothing is stored; all of it is calculated. */
window.MoneyStats = (() => {
  'use strict';

  const round2 = (n) => Math.round(n * 100) / 100;
  const pad = (n) => String(n).padStart(2, '0');
  const PALETTE = ['#FF8FB5', '#5BB8FF', '#FFD23F', '#4BD27A', '#B28CFF', '#FF9A3D'];
  const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const WEEKDAYS_LONG = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];

  // One entry per day of the month (up to today for the current month).
  function daily(ym) {
    const map = {};
    Money.inMonth(ym).forEach((r) => { map[r.date] = (map[r.date] || 0) + (Number(r.amount) || 0); });
    const out = [];
    const n = Money.dayCount(ym);
    for (let d = 1; d <= n; d++) {
      const date = ym + '-' + pad(d);
      out.push({ date, day: d, total: round2(map[date] || 0) });
    }
    return out;
  }

  // Top 5 categories, the rest grouped as "Everything else".
  function share(list) {
    const total = Money.sum(list);
    const rows = Money.byCategory(list);
    const parts = rows.slice(0, 5).map((e, i) => ({ emoji: e.cat.emoji, name: e.cat.name, total: e.total, color: PALETTE[i] }));
    const rest = rows.slice(5);
    if (rest.length) {
      parts.push({ emoji: '📦', name: 'Everything else', total: round2(rest.reduce((n, e) => n + e.total, 0)), color: PALETTE[5] });
    }
    parts.forEach((p) => { p.pct = total ? (p.total / total) * 100 : 0; });
    return parts;
  }

  // The last n months, ending at ym.
  function months(ym, n) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const m = Money.addMonths(ym, -i);
      out.push({ ym: m, spent: Money.sum(Money.inMonth(m)), income: Money.sum(MoneyPlan.incomeIn(m)), cur: i === 0 });
    }
    return out;
  }

  // Spending per weekday, Monday first.
  function weekdays(list) {
    const totals = [0, 0, 0, 0, 0, 0, 0];
    list.forEach((r) => {
      const i = (new Date(r.date + 'T00:00:00Z').getUTCDay() + 6) % 7;
      totals[i] += Number(r.amount) || 0;
    });
    return totals.map((t, i) => ({ name: WEEKDAYS[i], long: WEEKDAYS_LONG[i], total: round2(t) }));
  }

  function summary(ym, list, series) {
    const total = Money.sum(list);
    const n = Money.dayCount(ym);
    const current = ym === Money.thisMonth();
    const today = Store.todayKey();
    const bestDay = series.reduce((a, d) => (d.total > (a ? a.total : 0) ? d : a), null);
    const biggest = list.reduce((a, r) => ((Number(r.amount) || 0) > (a ? Number(a.amount) : 0) ? r : a), null);
    // Compare with the same days of last month, so a half month is not set against a whole one.
    const prev = Money.sum(Money.inMonth(Money.addMonths(ym, -1))
      .filter((r) => !current || Number(String(r.date).slice(8, 10)) <= n));
    return {
      total, count: list.length, bestDay, biggest,
      perDay: list.length ? Math.round(total / n) : 0,
      noSpend: series.filter((d) => d.total === 0 && d.date !== today).length,
      prev, change: prev > 0 ? Math.round(((total - prev) / prev) * 100) : null
    };
  }

  return { daily, share, months, weekdays, summary };
})();