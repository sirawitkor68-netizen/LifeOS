/* LifeOS money-plan.js: income, budgets and repeating bills. No screens here.
   Income: records in "money" with kind 'income'. Budgets: settings.moneyBudgets {categoryId: baht}.
   Bills: the "bills" collection. Paying a bill makes a normal expense that remembers billId and billMonth. */
window.MoneyPlan = (() => {
  'use strict';

  const COL = 'money';
  const BILLS = 'bills';
  const SAVE_ERROR = 'Could not save. Check Settings for storage problems.';
  const fail = (error) => ({ ok: false, error });
  const round2 = (n) => Math.round(n * 100) / 100;

  const SOURCES = [
    { id: 'allowance', emoji: '💵', name: 'Allowance' },
    { id: 'salary', emoji: '💼', name: 'Salary' },
    { id: 'side', emoji: '🛠️', name: 'Side job' },
    { id: 'gift', emoji: '🎁', name: 'Gift' },
    { id: 'other', emoji: '✨', name: 'Other' }
  ];
  const sourceOf = (id) => SOURCES.find((s) => s.id === id) || SOURCES[SOURCES.length - 1];

  function ordinal(n) {
    const v = n % 100;
    const s = v >= 11 && v <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
    return n + s;
  }

  /* ---------- the month on screen (shared by the Money screens) ---------- */
  let vm = null;
  const view = () => vm || Money.thisMonth();
  const setView = (ym) => { vm = ym >= Money.thisMonth() ? null : ym; return view(); };
  window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/money')) vm = null; });

  /* ---------- income ---------- */
  const incomes = () => Store.list(COL).filter((r) => r.kind === 'income');
  const getIncome = (id) => { const r = Store.get(COL, id); return r && r.kind === 'income' ? r : null; };
  const incomeIn = (ym) => incomes().filter((r) => String(r.date).startsWith(ym));

  function cleanIncome(d) {
    const amount = round2(Number(d.amount));
    if (!Number.isFinite(amount) || amount <= 0) return fail('Enter an amount above 0.');
    if (amount > 100000000) return fail('That amount is too large.');
    const date = /^\d{4}-\d{2}-\d{2}$/.test(d.date || '') ? d.date : Store.todayKey();
    if (date > Store.todayKey()) return fail('That date is in the future.');
    return { ok: true, data: { amount, source: sourceOf(d.source).id, date, note: String(d.note || '').trim().slice(0, 80) } };
  }
  function addIncome(d) {
    const c = cleanIncome(d);
    if (!c.ok) return c;
    const rec = Store.add(COL, { kind: 'income', ...c.data });
    return rec ? { ok: true, record: rec } : fail(SAVE_ERROR);
  }
  function updateIncome(id, d) {
    if (!getIncome(id)) return fail('Income not found.');
    const c = cleanIncome(d);
    if (!c.ok) return c;
    return Store.update(COL, id, c.data) ? { ok: true } : fail(SAVE_ERROR);
  }
  const removeIncome = (id) => Store.remove(COL, id);

  /* ---------- budgets (the same limit applies to every month) ---------- */
  function budgets() {
    const b = Store.settings().moneyBudgets;
    return b && typeof b === 'object' && !Array.isArray(b) ? b : {};
  }
  const budgetOf = (id) => { const n = Number(budgets()[id]); return n > 0 ? n : 0; };

  function setBudget(id, amount) {
    const n = round2(Number(amount) || 0);
    const next = { ...budgets() };
    if (n > 0) next[id] = n; else delete next[id];
    return Store.saveSettings({ moneyBudgets: next }) ? { ok: true } : fail(SAVE_ERROR);
  }

  function budgetRows(ym) {
    const list = Money.inMonth(ym);
    return Money.cats().map((c) => {
      const spent = Money.sum(list.filter((r) => Money.catOf(r.cat).id === c.id));
      const budget = budgetOf(c.id);
      return { cat: c, spent, budget, left: round2(budget - spent), over: budget > 0 && spent > budget };
    });
  }
  function budgetTotals(ym) {
    const rows = budgetRows(ym).filter((r) => r.budget > 0);
    return { planned: round2(rows.reduce((n, r) => n + r.budget, 0)), spent: round2(rows.reduce((n, r) => n + r.spent, 0)), count: rows.length };
  }

  // Sets budgets for categories without one, from last month's spending (rounded up to 100).
  function suggest() {
    const rows = budgetRows(Money.addMonths(Money.thisMonth(), -1));
    const next = { ...budgets() };
    let count = 0;
    rows.forEach((r) => {
      if (!budgetOf(r.cat.id) && r.spent > 0) { next[r.cat.id] = Math.ceil(r.spent / 100) * 100; count += 1; }
    });
    if (!count) return { ok: true, count: 0 };
    return Store.saveSettings({ moneyBudgets: next }) ? { ok: true, count } : fail(SAVE_ERROR);
  }

  /* ---------- bills ---------- */
  const activeBills = () => [];   // bills and subscriptions were removed from the app; old records stay in storage, unused
  const oldActiveBills = () => Store.list(BILLS).filter((b) => b && b.title && b.active !== false)
    .sort((a, b) => (a.day - b.day) || String(a.title).localeCompare(String(b.title)));
  const getBill = (id) => Store.get(BILLS, id);

  function cleanBill(d) {
    const title = String(d.title || '').trim().slice(0, 30);
    if (!title) return fail('Give the bill a name.');
    const amount = round2(Number(d.amount));
    if (!Number.isFinite(amount) || amount <= 0) return fail('Enter an amount above 0.');
    if (amount > 10000000) return fail('That amount is too large.');
    const day = Math.floor(Number(d.day));
    if (!(day >= 1 && day <= 28)) return fail('Pick a day from 1 to 28.');
    return { ok: true, data: { title, amount, cat: String(d.cat || 'bills'), day } };
  }
  function addBill(d) {
    const c = cleanBill(d);
    if (!c.ok) return c;
    const rec = Store.add(BILLS, { ...c.data, active: true, skipMonths: [] });
    return rec ? { ok: true, bill: rec } : fail(SAVE_ERROR);
  }
  function updateBill(id, d) {
    if (!getBill(id)) return fail('Bill not found.');
    const c = cleanBill(d);
    if (!c.ok) return c;
    return Store.update(BILLS, id, c.data) ? { ok: true } : fail(SAVE_ERROR);
  }
  const removeBill = (id) => Store.remove(BILLS, id);   // paid expenses stay in your history

  const dueDate = (b, ym) => ym + '-' + String(b.day).padStart(2, '0');
  const paidRecord = (b, ym) => Money.all().find((r) => r.billId === b.id && r.billMonth === ym) || null;
  const skipped = (b, ym) => (b.skipMonths || []).includes(ym);

  // paid | skipped | late | due
  function status(b, ym) {
    if (paidRecord(b, ym)) return 'paid';
    if (skipped(b, ym)) return 'skipped';
    return dueDate(b, ym) < Store.todayKey() ? 'late' : 'due';
  }

  function billTotals() {
    const ym = Money.thisMonth();
    let total = 0, paid = 0, left = 0;
    activeBills().forEach((b) => {
      const s = status(b, ym);
      if (s === 'skipped') return;
      total += b.amount;
      if (s === 'paid') paid += paidRecord(b, ym).amount; else left += b.amount;
    });
    return { total: round2(total), paid: round2(paid), left: round2(left) };
  }

  function pay(id) {
    const b = getBill(id);
    if (!b) return fail('Bill not found.');
    const ym = Money.thisMonth();
    if (paidRecord(b, ym)) return fail('Already marked as paid.');
    const rec = Store.add(COL, {
      kind: 'expense', amount: b.amount, cat: b.cat, date: Store.todayKey(), note: b.title, billId: b.id, billMonth: ym
    });
    if (!rec) return fail(SAVE_ERROR);
    if (skipped(b, ym)) Store.update(BILLS, id, { skipMonths: (b.skipMonths || []).filter((m) => m !== ym) });
    return { ok: true, record: rec };
  }
  function unpay(id) {
    const b = getBill(id);
    const rec = b ? paidRecord(b, Money.thisMonth()) : null;
    return rec ? Store.remove(COL, rec.id) : false;
  }
  function skip(id) {
    const b = getBill(id);
    if (!b) return fail('Bill not found.');
    const ym = Money.thisMonth();
    if (skipped(b, ym)) return { ok: true };
    return Store.update(BILLS, id, { skipMonths: [...(b.skipMonths || []), ym] }) ? { ok: true } : fail(SAVE_ERROR);
  }
  function unskip(id) {
    const b = getBill(id);
    if (!b) return fail('Bill not found.');
    const ym = Money.thisMonth();
    return Store.update(BILLS, id, { skipMonths: (b.skipMonths || []).filter((m) => m !== ym) }) ? { ok: true } : fail(SAVE_ERROR);
  }

  return {
    SOURCES, sourceOf, ordinal, view, setView,
    incomes, getIncome, incomeIn, addIncome, updateIncome, removeIncome,
    budgetOf, setBudget, budgetRows, budgetTotals, suggest,
    activeBills, getBill, addBill, updateBill, removeBill,
    dueDate, paidRecord, status, billTotals, pay, unpay, skip, unskip
  };
})();