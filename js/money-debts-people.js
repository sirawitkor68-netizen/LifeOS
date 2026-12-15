/* LifeOS money-debts-people.js: debts grouped by person (balance, history, payments, settle up).
   Extends MoneyDebts. No screens here. */
(() => {
  'use strict';
  const D = window.MoneyDebts;
  const fail = (error) => ({ ok: false, error });
  const round2 = (n) => Math.round(n * 100) / 100;
  const keyOf = (name) => String(name || '').trim().toLowerCase();

  // Everyone you have a debt with. "Mai" and "mai" count as the same person.
  function persons() {
    const map = new Map();
    D.all().forEach((d) => {
      const k = keyOf(d.person);
      const e = map.get(k) || { key: k, name: d.person, newest: '', debts: [] };
      e.debts.push(d);
      const stamp = String(d.createdAt || d.date);
      if (stamp >= e.newest) { e.newest = stamp; e.name = d.person; }
      map.set(k, e);
    });
    return [...map.values()].map((e) => {
      const open = e.debts.filter((d) => !D.isSettled(d));
      const sum = (dir) => round2(open.filter((d) => d.dir === dir).reduce((n, d) => n + D.left(d), 0));
      const owed = sum('owed');
      const owe = sum('owe');
      const dues = open.map((d) => d.due).filter(Boolean).sort();
      return { key: e.key, name: e.name, debts: e.debts, open: open.length > 0, owed, owe, net: round2(owed - owe), nextDue: dues[0] || '' };
    });
  }
  const person = (key) => persons().find((p) => p.key === keyOf(key)) || null;

  // Every transaction with a person, newest first, with the balance after each one.
  // balance > 0 means they owe me, balance < 0 means I owe them.
  function ledger(key) {
    const p = person(key);
    if (!p) return null;
    const ev = [];
    let seq = 0;
    p.debts.forEach((d) => {
      ev.push({ type: 'new', dir: d.dir, date: d.date, order: 0, seq: seq++, amount: d.amount, note: d.note || '', debtId: d.id,
        delta: d.dir === 'owed' ? d.amount : -d.amount });
      D.payments(d).forEach((x) => ev.push({ type: 'pay', dir: d.dir, date: x.date, order: 1, seq: seq++, amount: x.amount, note: '', debtId: d.id,
        delta: d.dir === 'owed' ? -x.amount : x.amount }));
    });
    ev.sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.order - b.order || a.seq - b.seq);
    let bal = 0;
    ev.forEach((e) => { bal = round2(bal + e.delta); e.balance = bal; });
    return { ...p, events: ev.reverse() };
  }

  // One payment of any size, spread over that person's open debts, oldest first.
  function payPerson(key, dir, amount, date) {
    const p = person(key);
    if (!p) return fail('Not found.');
    const n = round2(Number(amount));
    if (!Number.isFinite(n) || n <= 0) return fail('Enter an amount above 0.');
    const open = p.debts.filter((d) => d.dir === dir && !D.isSettled(d)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const total = round2(open.reduce((s, d) => s + D.left(d), 0));
    if (n > total) return fail('That is more than what is left (' + Money.fmt(total) + ').');
    let rest = n;
    for (const d of open) {
      if (rest <= 0) break;
      const part = Math.min(rest, D.left(d));
      const r = D.addPayment(d.id, part, date);
      if (!r.ok) return r;
      rest = round2(rest - part);
    }
    return { ok: true };
  }

  // Closes every open entry with this person.
  function settlePerson(key) {
    const p = person(key);
    if (!p) return fail('Not found.');
    for (const d of p.debts.filter((x) => !D.isSettled(x))) {
      const r = D.settle(d.id);
      if (!r.ok) return r;
    }
    return { ok: true };
  }

  Object.assign(D, { keyOf, persons, person, ledger, payPerson, settlePerson });
})();