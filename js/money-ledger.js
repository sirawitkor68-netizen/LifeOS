/* LifeOS money-ledger.js: one list of every money movement and the CASH balance. No screens here.
   Cash = starting balance + income + cash borrowed + cash received back - spent - cash lent - cash paid back.
   Debts "on account" (cash === false) move no cash until a payment is made. Payments always move cash.
   Receivable = what people owe me, payable = what I owe. Both are read from the debts, never stored twice. */
window.MoneyLedger = (() => {
  'use strict';

  const SAVE_ERROR = 'Could not save. Check Settings for storage problems.';
  const round2 = (n) => Math.round(n * 100) / 100;

  /* ---------- starting balance ---------- */
  function hasOpening() {
    const v = Store.settings().moneyOpening;
    return v !== undefined && v !== null && Number.isFinite(Number(v));
  }
  const opening = () => (hasOpening() ? round2(Number(Store.settings().moneyOpening)) : 0);

  function setOpening(amount) {
    const n = round2(Number(amount));
    if (!Number.isFinite(n) || n < 0 || n > 1000000000) return { ok: false, error: 'That amount is not valid.' };
    return Store.saveSettings({ moneyOpening: n }) ? { ok: true } : { ok: false, error: SAVE_ERROR };
  }

  /* ---------- every movement, oldest first, each with the cash balance after it ---------- */
  function entries() {
    const out = [];
    const push = (e) => out.push({ order: 0, memo: 0, cash: true, ...e });

    Money.all().forEach((r) => {
      const c = Money.catOf(r.cat);
      const bill = !!r.billId;
      const card = r.acct === 'card';
      push({
        kind: bill ? 'bill' : 'expense', ref: r.id, date: r.date, stamp: String(r.createdAt || ''),
        delta: card ? 0 : -(Number(r.amount) || 0), memo: card ? (Number(r.amount) || 0) : 0, card,
        emoji: bill ? '🔁' : c.emoji, title: r.note || c.name,
        sub: (bill ? 'Bill paid  |  ' + c.name : c.name) + (card ? '  |  💳 Card' : '')
      });
    });

    MoneyPlan.incomes().forEach((r) => {
      const s = MoneyPlan.sourceOf(r.source);
      push({
        kind: 'income', ref: r.id, date: r.date, stamp: String(r.createdAt || ''),
        delta: Number(r.amount) || 0, emoji: s.emoji, title: r.note || s.name, sub: 'Income  |  ' + s.name
      });
    });

    MoneyDebts.all().forEach((d) => {
      const owe = d.dir === 'owe';
      const cash = d.cash !== false;
      const key = MoneyDebts.keyOf(d.person);
      const stamp = String(d.createdAt || d.date);
      const amount = Number(d.amount) || 0;
      push({
        kind: owe ? 'borrow' : 'lend', ref: key, date: d.date, stamp,
        delta: cash ? (owe ? amount : -amount) : 0, memo: amount, cash,
        emoji: owe ? '🙇' : '🤝', title: (owe ? 'Borrowed from ' : 'Lent to ') + d.person,
        sub: (cash ? 'Debt, cash' : 'Debt, on account') + (d.note ? '  |  ' + d.note : '')
      });
      MoneyDebts.payments(d).forEach((p) => {
        const x = Number(p.amount) || 0;
        push({
          order: 1, kind: owe ? 'repay' : 'received', ref: key, date: p.date, stamp, delta: owe ? -x : x, memo: x,
          emoji: '💸', title: owe ? 'Paid back ' + d.person : d.person + ' paid me back', sub: 'Debt payment, cash'
        });
      });
    });

    MoneyCard.payments().forEach((r) => {
      push({
        order: 1, kind: 'cardpay', ref: r.id, date: r.date, stamp: String(r.createdAt || ''),
        delta: -(Number(r.amount) || 0), emoji: '💳', title: 'Paid card bill', sub: 'Transfer to the card, not spending'
      });
    });

    MoneyPot.moves().forEach((r) => {
      const into = r.dir === 'in';
      push({
        order: 1, kind: into ? 'potin' : 'potout', ref: r.id, date: r.date, stamp: String(r.createdAt || ''),
        delta: into ? -(Number(r.amount) || 0) : (Number(r.amount) || 0), emoji: '📈',
        title: into ? 'Moved to the pot' : 'Moved back from the pot', sub: 'Transfer, not spending'
      });
    });

    out.sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.order - b.order || a.stamp.localeCompare(b.stamp));
    let bal = opening();
    out.forEach((e) => { bal = round2(bal + e.delta); e.balance = bal; });
    return out;
  }

  function balance() {
    const e = entries();
    return e.length ? e[e.length - 1].balance : opening();
  }

  // Cash, receivable, payable, total assets and net worth.
  function position() {
    const cash = balance();
    const t = MoneyDebts.totals();
    const pot = MoneyPot.value();
    const assets = round2(cash + t.owed + pot);
    const card = MoneyCard.owed();
    return { cash, receivable: t.owed, payable: t.owe, card, pot, assets, equity: round2(assets - t.owe - card) };
  }

  /* ---------- one month (cash only: on-account entries add 0) ---------- */
  function flows(ym) {
    const es = entries().filter((e) => String(e.date).startsWith(ym));
    const sum = (kinds) => round2(es.filter((e) => kinds.includes(e.kind)).reduce((n, e) => n + Math.abs(e.delta), 0));
    const f = {
      income: sum(['income']), borrowed: sum(['borrow']), received: sum(['received']),
      spent: sum(['expense', 'bill']), bills: sum(['bill']), lent: sum(['lend']), repaid: sum(['repay']), cardpaid: sum(['cardpay']), potin: sum(['potin']), potout: sum(['potout'])
    };
    f.in = round2(f.income + f.borrowed + f.received + f.potout);
    f.out = round2(f.spent + f.lent + f.repaid + f.cardpaid + f.potin);
    f.net = round2(f.in - f.out);
    return f;
  }

  // Money still open with a pay-back date on or before the end of the month (late ones included).
  // dir 'owe' = what I must pay, 'owed' = what is due back to me.
  function dueByMonthEnd(ym, dir) {
    const end = Money.addMonths(ym, 1) + '-01';
    return round2(MoneyDebts.open(dir).filter((d) => d.due && d.due < end).reduce((n, d) => n + MoneyDebts.left(d), 0));
  }

  return { hasOpening, opening, setOpening, entries, balance, position, flows, dueByMonthEnd };
})();