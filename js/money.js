/* LifeOS money.js: expenses and categories. No screens here.
   Records live in the "money" collection with kind: 'expense' (income joins in the next step).
   Your own categories live in settings.moneyCats. Amounts are in baht. */
window.Money = (() => {
  'use strict';

  const COL = 'money';
  const SAVE_ERROR = 'Could not save. Check Settings for storage problems.';

  const DEFAULT_CATS = [
    { id: 'food', emoji: '🍜', name: 'Food' },
    { id: 'transport', emoji: '🚌', name: 'Transport' },
    { id: 'study', emoji: '📚', name: 'Study' },
    { id: 'fun', emoji: '🎮', name: 'Fun' },
    { id: 'shopping', emoji: '🛍️', name: 'Shopping' },
    { id: 'health', emoji: '💊', name: 'Health' },
    { id: 'bills', emoji: '🏠', name: 'Bills' },
    { id: 'other', emoji: '🎁', name: 'Other' }
  ];
  const SUGGESTED = [
    { emoji: '☕', name: 'Coffee' }, { emoji: '🐶', name: 'Pets' }, { emoji: '🎬', name: 'Movies' },
    { emoji: '✈️', name: 'Travel' }, { emoji: '💄', name: 'Beauty' }, { emoji: '🎁', name: 'Gifts' },
    { emoji: '💻', name: 'Gadgets' }, { emoji: '🏋️', name: 'Gym' }
  ];
  const EMOJIS = ['🏷️', '☕', '🐶', '🎬', '✈️', '💄', '🎁', '💻', '🏋️', '🧾', '🍰', '🎵'];

  const fail = (error) => ({ ok: false, error });
  const round2 = (n) => Math.round(n * 100) / 100;

  function fmt(n) {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency', currency: Store.CURRENCY, minimumFractionDigits: 0, maximumFractionDigits: 2
    }).format(n || 0);
  }

  /* ---------- categories ---------- */
  function custom() {
    const c = Store.settings().moneyCats;
    return Array.isArray(c) ? c.filter((x) => x && x.id && x.name) : [];
  }
  const cats = () => [...DEFAULT_CATS, ...custom()];
  // A removed category falls back to "Other", so nothing is ever lost.
  const catOf = (id) => cats().find((c) => c.id === id) || DEFAULT_CATS[DEFAULT_CATS.length - 1];
  const isCustom = (id) => custom().some((c) => c.id === id);

  function addCat(emoji, name) {
    const n = String(name || '').trim().slice(0, 16);
    if (!n) return fail('Give the category a name.');
    if (cats().some((c) => c.name.toLowerCase() === n.toLowerCase())) return fail('You already have a category called ' + n + '.');
    if (custom().length >= 20) return fail('That is plenty of categories already (20).');
    const c = { id: 'c-' + Store.uid().slice(0, 8), emoji: emoji || '🏷️', name: n };
    return Store.saveSettings({ moneyCats: [...custom(), c] }) ? { ok: true, cat: c } : fail(SAVE_ERROR);
  }
  function removeCat(id) {
    if (!isCustom(id)) return fail('The built-in categories stay.');
    return Store.saveSettings({ moneyCats: custom().filter((c) => c.id !== id) }) ? { ok: true } : fail(SAVE_ERROR);
  }

  /* ---------- expenses ---------- */
  const all = () => Store.list(COL).filter((r) => r.kind === 'expense');
  const get = (id) => { const r = Store.get(COL, id); return r && r.kind === 'expense' ? r : null; };

  function clean(d) {
    const amount = round2(Number(d.amount));
    if (!Number.isFinite(amount) || amount <= 0) return fail('Enter an amount above 0.');
    if (amount > 10000000) return fail('That amount is too large.');
    const date = /^\d{4}-\d{2}-\d{2}$/.test(d.date || '') ? d.date : Store.todayKey();
    if (date > Store.todayKey()) return fail('That date is in the future.');
    const data = { amount, cat: String(d.cat || 'other'), date, note: String(d.note || '').trim().slice(0, 80) };
    if (d.acct === 'card' || d.acct === 'bank') data.acct = d.acct;
    return { ok: true, data };
  }

  function add(d) {
    const c = clean(d);
    if (!c.ok) return c;
    const rec = Store.add(COL, { kind: 'expense', ...c.data });
    return rec ? { ok: true, record: rec } : fail(SAVE_ERROR);
  }
  function update(id, d) {
    if (!get(id)) return fail('Expense not found.');
    const c = clean(d);
    if (!c.ok) return c;
    const rec = Store.update(COL, id, c.data);
    return rec ? { ok: true, record: rec } : fail(SAVE_ERROR);
  }
  const remove = (id) => Store.remove(COL, id);

  /* ---------- months and totals ---------- */
  const sum = (list) => round2(list.reduce((n, r) => n + (Number(r.amount) || 0), 0));
  const thisMonth = () => Store.todayKey().slice(0, 7);
  const inMonth = (ym) => all().filter((r) => String(r.date).startsWith(ym));

  function addMonths(ym, n) {
    const p = ym.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1 + n, 1)).toISOString().slice(0, 7);
  }
  function monthLabel(ym) {
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' })
      .format(new Date(ym + '-01T00:00:00Z'));
  }
  function daysIn(ym) {
    const p = ym.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1], 0)).getUTCDate();
  }
  // Days to divide by for "about X a day": so far this month, or the whole month if it is over.
  const dayCount = (ym) => (ym === thisMonth() ? Number(Store.todayKey().slice(8, 10)) : daysIn(ym));

  function byCategory(list) {
    const map = new Map();
    list.forEach((r) => {
      const c = catOf(r.cat);
      const e = map.get(c.id) || { cat: c, total: 0, count: 0 };
      e.total += Number(r.amount) || 0;
      e.count += 1;
      map.set(c.id, e);
    });
    return [...map.values()].map((e) => ({ ...e, total: round2(e.total) })).sort((a, b) => b.total - a.total);
  }

  function byDay(list) {
    const map = {};
    list.forEach((r) => { (map[r.date] = map[r.date] || []).push(r); });
    return Object.keys(map).sort().reverse().map((date) => ({
      date,
      total: sum(map[date]),
      items: map[date].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    }));
  }

  function dayLabel(date) {
    const t = Store.todayKey();
    if (date === t) return 'Today';
    if (date === Quests.addDays(t, -1)) return 'Yesterday';
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
      .format(new Date(date + 'T00:00:00Z'));
  }

  return {
    DEFAULT_CATS, SUGGESTED, EMOJIS, fmt, cats, catOf, isCustom, addCat, removeCat,
    all, get, add, update, remove, sum, thisMonth, inMonth, addMonths, monthLabel, dayCount,
    byCategory, byDay, dayLabel
  };
})();