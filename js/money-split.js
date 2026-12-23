/* LifeOS money-split.js: split a bill with other people. No screens here.
   Collection "splits": { date, total, acct, cat, note, mode, includeMe, mine }.
   One split makes: (1) an expense for MY share (if above 0) with splitId, and
   (2) one "owed to me" debt per friend with splitId.
   Paid from the bank: the debts are cash debts, so the bank drops by the full bill (my share + what I lent).
   Paid with the card: the debts carry acct 'card' and are on account (no bank cash), and MoneyCard counts them
   in the card owed, so the card goes up by the full bill and the bank does not move.
   When a friend pays, the normal debt payment adds that cash to the bank. */
window.MoneySplit = (() => {
  'use strict';

  const COL = 'splits';
  const SAVE_ERROR = 'Could not save. Check Settings for storage problems.';
  const round2 = (n) => Math.round(n * 100) / 100;
  const fail = (error) => ({ ok: false, error });
  const validDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const keyOf = (n) => String(n || '').trim().toLowerCase();

  // f: { total, people: [names], includeMe, mode: 'equal' | 'custom', custom: { lowercaseName: amount } }
  // Works in satang (whole numbers) so the shares always add up exactly.
  function compute(f) {
    const totalC = Math.round(Number(f.total) * 100);
    if (!Number.isFinite(totalC) || totalC <= 0) return fail('Enter the bill total (above 0).');
    if (totalC > 1000000000) return fail('That amount is too large.');

    const seen = new Set();
    const people = [];
    (f.people || []).forEach((n) => {
      const name = String(n || '').trim().slice(0, 30);
      if (name && !seen.has(keyOf(name))) { seen.add(keyOf(name)); people.push(name); }
    });
    if (!people.length) return fail('Pick at least one person to split with.');
    if (people.length > 15) return fail('That is a lot of people (15 at most).');

    const me = !!f.includeMe;
    let mineC = 0;
    let shares = [];
    if (f.mode === 'custom') {
      let sum = 0;
      for (const name of people) {
        const c = Math.round(Number((f.custom || {})[keyOf(name)]) * 100);
        if (!Number.isFinite(c) || c <= 0) return fail('Enter an amount for ' + name + '.');
        sum += c;
        shares.push({ name, c });
      }
      if (me) {
        mineC = totalC - sum;
        if (mineC < 0) return fail('The amounts add up to more than the bill.');
      } else if (sum !== totalC) {
        return fail('The amounts add up to ' + Money.fmt(sum / 100) + ' but the bill is ' + Money.fmt(totalC / 100) + '.');
      }
    } else {
      const n = people.length + (me ? 1 : 0);
      const base = Math.floor(totalC / n);
      if (base < 1) return fail('That bill is too small to split between so many people.');
      let rem = totalC - base * n;
      if (me) { mineC = base + (rem > 0 ? 1 : 0); if (rem > 0) rem -= 1; }
      shares = people.map((name) => { const c = base + (rem > 0 ? 1 : 0); if (rem > 0) rem -= 1; return { name, c }; });
    }
    return {
      ok: true, total: totalC / 100, mine: mineC / 100, includeMe: me, mode: f.mode === 'custom' ? 'custom' : 'equal',
      shares: shares.map((s) => ({ name: s.name, amount: s.c / 100 }))
    };
  }

  // f: compute() fields plus { acct, cat, date, note }
  function create(f) {
    const c = compute(f);
    if (!c.ok) return c;
    const acct = f.acct === 'card' ? 'card' : 'bank';
    const date = validDay(f.date) ? f.date : Store.todayKey();
    if (date > Store.todayKey()) return fail('That date is in the future.');
    const note = String(f.note || '').trim().slice(0, 60);
    const cat = String(f.cat || 'other');

    const made = [];
    const undo = () => made.forEach(([col, id]) => Store.remove(col, id));
    const add = (col, rec) => { const r = Store.add(col, rec); if (r) made.push([col, r.id]); return r; };

    const split = add(COL, { date, total: c.total, acct, cat, note, mode: c.mode, includeMe: c.includeMe, mine: c.mine });
    if (!split) { undo(); return fail(SAVE_ERROR); }
    if (c.mine > 0 && !add('money', { kind: 'expense', amount: c.mine, cat, date, note: note || 'Shared bill', acct, splitId: split.id })) {
      undo(); return fail(SAVE_ERROR);
    }
    for (const s of c.shares) {
      const d = add('debts', {
        dir: 'owed', person: s.name, amount: s.amount, date, due: '', cash: acct === 'bank',
        note: note || 'Shared bill', payments: [], splitId: split.id, acct
      });
      if (!d) { undo(); return fail(SAVE_ERROR); }
    }
    return { ok: true, split, computed: c };
  }

  /* ---------- reading ---------- */
  const all = () => Store.list(COL).filter((s) => s && validDay(s.date));
  const get = (id) => all().find((s) => s.id === id) || null;
  const debtsOf = (id) => MoneyDebts.all().filter((d) => d.splitId === id);
  const expenseOf = (id) => Money.all().find((r) => r.splitId === id) || null;

  function summary(id) {
    const debts = debtsOf(id);
    return {
      count: debts.length,
      paid: debts.filter((d) => MoneyDebts.isSettled(d)).length,
      left: round2(debts.reduce((n, d) => n + MoneyDebts.left(d), 0))
    };
  }

  // Removes the whole split, as if it never happened. Not allowed once someone has paid.
  function remove(id) {
    const sp = get(id);
    if (!sp) return fail('Bill not found.');
    const debts = debtsOf(id);
    if (debts.some((d) => MoneyDebts.paid(d) > 0)) {
      return fail('Someone has already paid you back for this bill. Undo those payments in Debts first.');
    }
    debts.forEach((d) => Store.remove('debts', d.id));
    const exp = expenseOf(id);
    if (exp) Store.remove('money', exp.id);
    Store.remove(COL, id);
    return { ok: true };
  }

  return { compute, create, all, get, debtsOf, expenseOf, summary, remove };
})();
