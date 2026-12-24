/* LifeOS money-card.js: one credit card that resets every month. No screens here.
   Card used this month = what I typed at setup (owed0, only for the month it was typed)
   + expenses paid with the card this month + friends' shares of card bills this month - card payments this month.
   Card left = limit - used. On the 1st the card starts again from 0; older months stay in history.
   Expenses carry acct: 'card' or 'bank' (no acct means bank).
   Old card payments live in collection "cardpay" { date, amount } and still move bank cash.
   Setting "moneyCard": { limit, owed0, owed0Month, set }. */
window.MoneyCard = (() => {
  'use strict';

  const COL = 'cardpay';
  const SAVE_ERROR = 'Could not save. Check Settings for storage problems.';
  const DEFAULT_LIMIT = 40000;
  const round2 = (n) => Math.round(n * 100) / 100;
  const fail = (error) => ({ ok: false, error });
  const validDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const month = () => Money.thisMonth();
  const inMonth = (r) => String(r.date || '').startsWith(month());
  const sum = (list) => round2(list.reduce((n, r) => n + (Number(r.amount) || 0), 0));

  function config() {
    const s = Store.settings().moneyCard;
    const c = s && typeof s === 'object' ? s : {};
    return {
      set: !!c.set,
      limit: Number(c.limit) > 0 ? Number(c.limit) : DEFAULT_LIMIT,
      owed0: c.owed0Month === month() && Number(c.owed0) > 0 ? Number(c.owed0) : 0
    };
  }

  const spentOnCard = () => round2(
    sum(Money.all().filter((r) => r.acct === 'card' && inMonth(r)))
    + sum(MoneyDebts.all().filter((d) => d.acct === 'card' && inMonth(d))));
  const payments = () => Store.list(COL).filter((r) => validDay(r.date) && Number(r.amount) > 0);
  const getPay = (id) => payments().find((r) => r.id === id) || null;
  const paidThisMonth = () => sum(payments().filter(inMonth));
  const owed = () => Math.max(0, round2(config().owed0 + spentOnCard() - paidThisMonth()));

  // Everything the Money screen needs.
  function position() {
    const c = config();
    const o = owed();
    const bank = MoneyLedger.balance();
    const left = round2(c.limit - o);
    return {
      set: c.set, limit: c.limit, owed: o, left, over: left < 0, ratio: c.limit > 0 ? o / c.limit : 0,
      bank, spendable: round2(bank + Math.max(0, left))
    };
  }

  // o: { bankNow, limit, owedNow }. bankNow and owedNow may be null (leave as they are).
  // owedNow = what the card has used so far THIS month.
  function setup(o) {
    const limit = round2(Number(o.limit));
    if (!Number.isFinite(limit) || limit <= 0 || limit > 10000000) return fail('Enter a card limit above 0.');

    let owed0 = config().owed0;
    if (o.owedNow !== null && o.owedNow !== undefined) {
      const n = round2(Number(o.owedNow));
      if (!Number.isFinite(n) || n < 0 || n > 100000000) return fail('Enter what the card has used this month (0 or more).');
      owed0 = round2(n - (spentOnCard() - paidThisMonth()));
      if (owed0 < 0) return fail('The card entries you already added this month come to more than that. Edit or delete some, or type a higher number.');
    }

    let opening = null;
    if (o.bankNow !== null && o.bankNow !== undefined) {
      const b = round2(Number(o.bankNow));
      if (!Number.isFinite(b) || b < 0 || b > 1000000000) return fail('Enter your bank balance now (0 or more).');
      opening = round2(b - (MoneyLedger.balance() - MoneyLedger.opening()));
      if (opening < 0) return fail('Your entries already come to more than that. Check them in Wallet, or type a higher number.');
    }

    if (!Store.saveSettings({ moneyCard: { limit, owed0, owed0Month: month(), set: true } })) return fail(SAVE_ERROR);
    if (opening !== null) return MoneyLedger.setOpening(opening);
    return { ok: true };
  }

  /* ---------- old card payments (the button is gone, but old ones can still be edited or deleted) ---------- */
  function cleanPay(f, editId) {
    const amount = round2(Number(f.amount));
    if (!Number.isFinite(amount) || amount <= 0) return fail('Enter an amount above 0.');
    const date = validDay(f.date) ? f.date : Store.todayKey();
    if (date > Store.todayKey()) return fail('That date is in the future.');
    return { ok: true, data: { date, amount } };
  }
  function addPay(f) {
    const c = cleanPay(f, '');
    if (!c.ok) return c;
    return Store.add(COL, c.data) ? { ok: true } : fail(SAVE_ERROR);
  }
  function updatePay(id, f) {
    if (!getPay(id)) return fail('Payment not found.');
    const c = cleanPay(f, id);
    if (!c.ok) return c;
    return Store.update(COL, id, c.data) ? { ok: true } : fail(SAVE_ERROR);
  }
  const removePay = (id) => Store.remove(COL, id);

  return { DEFAULT_LIMIT, config, owed, position, setup, payments, getPay, addPay, updatePay, removePay };
})();
