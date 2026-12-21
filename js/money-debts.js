/* LifeOS money-debts.js: money I owe and money owed to me. No screens here.
   Records live in the "debts" collection:
   { dir: 'owe' | 'owed', person, amount, date, due, note, payments: [{ id, date, amount }] }.
   Debts are tracked on their own: they do not change Spending, budgets or Safe to Spend. */
window.MoneyDebts = (() => {
  'use strict';

  const COL = 'debts';
  const SAVE_ERROR = 'Could not save. Check Settings for storage problems.';
  const fail = (error) => ({ ok: false, error });
  const round2 = (n) => Math.round(n * 100) / 100;
  const DATE = /^\d{4}-\d{2}-\d{2}$/;

  const DIRS = {
    owe: { emoji: '🙇', label: 'I owe someone', title: 'I owe' },
    owed: { emoji: '🤝', label: 'Someone owes me', title: 'Owed to me' }
  };

  /* ---------- reading ---------- */
  const all = () => Store.list(COL).filter((d) => d && d.person && DIRS[d.dir]);
  const get = (id) => { const d = Store.get(COL, id); return d && d.person && DIRS[d.dir] ? d : null; };
  const payments = (d) => (Array.isArray(d.payments) ? d.payments : []);
  const paid = (d) => round2(payments(d).reduce((n, p) => n + (Number(p.amount) || 0), 0));
  const left = (d) => Math.max(0, round2((Number(d.amount) || 0) - paid(d)));
  const isSettled = (d) => left(d) <= 0;
  const lastPaid = (d) => payments(d).reduce((a, p) => (String(p.date) > a ? String(p.date) : a), '');

  // Nearest pay-back date first, debts without a date last.
  const byDue = (a, b) => (a.due || '9999').localeCompare(b.due || '9999') || String(b.date).localeCompare(String(a.date));
  const open = (dir) => all().filter((d) => d.dir === dir && !isSettled(d)).sort(byDue);
  const closed = () => all().filter(isSettled)
    .sort((a, b) => (lastPaid(b) || b.date).localeCompare(lastPaid(a) || a.date));

  function totals() {
    const sum = (dir) => round2(open(dir).reduce((n, d) => n + left(d), 0));
    return { owe: sum('owe'), owed: sum('owed'), oweCount: open('owe').length, owedCount: open('owed').length };
  }

  // Names you used before, newest first, for one-tap choosing.
  function people() {
    const seen = [];
    all().slice().sort((a, b) => String(b.createdAt || b.date).localeCompare(String(a.createdAt || a.date)))
      .forEach((d) => { if (!seen.includes(d.person)) seen.push(d.person); });
    return seen.slice(0, 6);
  }

  // none | ok | soon (within 7 days) | late
  function dueInfo(d) {
    if (!d.due) return { state: 'none', days: null };
    const days = Math.round((Date.parse(d.due + 'T00:00:00Z') - Date.parse(Store.todayKey() + 'T00:00:00Z')) / 86400000);
    return { state: days < 0 ? 'late' : days <= 7 ? 'soon' : 'ok', days };
  }

  /* ---------- writing ---------- */
  function clean(d) {
    const person = String(d.person || '').trim().slice(0, 30);
    if (!person) return fail('Who is it with? Pick a name or type one.');
    if (!DIRS[d.dir]) return fail('Choose who owes whom.');
    const amount = round2(Number(d.amount));
    if (!Number.isFinite(amount) || amount <= 0) return fail('Enter an amount above 0.');
    if (amount > 100000000) return fail('That amount is too large.');
    const date = DATE.test(d.date || '') ? d.date : Store.todayKey();
    if (date > Store.todayKey()) return fail('That date is in the future.');
    let due = d.due === 'none' || !d.due ? '' : String(d.due);
    if (due && !DATE.test(due)) return fail('That pay-back date is not valid.');
    if (due && due < date) return fail('The pay-back date is before the date it happened.');
    return { ok: true, data: { dir: d.dir, person, amount, date, due, cash: d.cash !== false, note: String(d.note || '').trim().slice(0, 80) } };
  }

  function add(d) {
    const c = clean(d);
    if (!c.ok) return c;
    const rec = Store.add(COL, { ...c.data, payments: [] });
    return rec ? { ok: true, record: rec } : fail(SAVE_ERROR);
  }

  function update(id, d) {
    const cur = get(id);
    if (!cur) return fail('Not found.');
    const c = clean(d);
    if (!c.ok) return c;
    if (c.data.amount < paid(cur)) return fail('The amount cannot be less than what is already paid (' + Money.fmt(paid(cur)) + ').');
    return Store.update(COL, id, c.data) ? { ok: true } : fail(SAVE_ERROR);
  }

  const remove = (id) => Store.remove(COL, id);

  function addPayment(id, amount, date) {
    const d = get(id);
    if (!d) return fail('Not found.');
    const n = round2(Number(amount));
    if (!Number.isFinite(n) || n <= 0) return fail('Enter an amount above 0.');
    if (n > left(d)) return fail('That is more than what is left (' + Money.fmt(left(d)) + ').');
    const day = DATE.test(date || '') ? date : Store.todayKey();
    if (day > Store.todayKey()) return fail('That date is in the future.');
    const p = { id: Store.uid().slice(0, 8), date: day, amount: n };
    return Store.update(COL, id, { payments: [...payments(d), p] }) ? { ok: true } : fail(SAVE_ERROR);
  }

  function settle(id) {
    const d = get(id);
    if (!d) return fail('Not found.');
    if (isSettled(d)) return fail('Already settled.');
    return addPayment(id, left(d), Store.todayKey());
  }

  function undoPayment(id) {
    const d = get(id);
    if (!d || !payments(d).length) return fail('No payments to undo.');
    return Store.update(COL, id, { payments: payments(d).slice(0, -1) }) ? { ok: true } : fail(SAVE_ERROR);
  }

  return {
    DIRS, all, get, payments, paid, left, isSettled, open, closed, totals, people, dueInfo,
    add, update, remove, addPayment, settle, undoPayment
  };
})();