/* LifeOS money-pot.js: one stock pot. No screens here.
   Moves live in collection "potmoves" { date, amount, dir: 'in' | 'out' } (in = bank to pot, out = pot to bank).
   Pot value = money moved in minus moved out, plus gain. Gain is set when you type the pot's value by hand
   (setting "moneyPot": { gain, set }). So editing or deleting a move never leaves the numbers out of sync.
   Moving money is a transfer, not spending. */
window.MoneyPot = (() => {
  'use strict';

  const COL = 'potmoves';
  const SAVE_ERROR = 'Could not save. Check Settings for storage problems.';
  const round2 = (n) => Math.round(n * 100) / 100;
  const fail = (error) => ({ ok: false, error });
  const validDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

  function config() {
    const s = Store.settings().moneyPot;
    const c = s && typeof s === 'object' ? s : {};
    return { set: !!c.set, gain: Number.isFinite(Number(c.gain)) ? Number(c.gain) : 0 };
  }

  const moves = () => Store.list(COL).filter((r) => validDay(r.date) && Number(r.amount) > 0 && (r.dir === 'in' || r.dir === 'out'));
  const getMove = (id) => moves().find((r) => r.id === id) || null;
  const effect = (r) => (r.dir === 'in' ? 1 : -1) * Number(r.amount);
  const net = () => round2(moves().reduce((n, r) => n + effect(r), 0));
  const gain = () => round2(config().gain);
  const value = () => round2(net() + gain());
  const active = () => config().set || moves().length > 0;
  // What the pot would hold if this move did not exist.
  const valueWithout = (rec) => round2(value() - (rec ? effect(rec) : 0));

  // Type what the pot is worth now. The difference from the money moved in is the gain or loss.
  function setValue(v) {
    const n = round2(Number(v));
    if (!Number.isFinite(n) || n < 0 || n > 1000000000) return fail('Enter what the pot is worth now (0 or more).');
    return Store.saveSettings({ moneyPot: { gain: round2(n - net()), set: true } }) ? { ok: true } : fail(SAVE_ERROR);
  }

  function cleanMove(f, editId) {
    if (f.dir !== 'in' && f.dir !== 'out') return fail('Choose a direction.');
    const amount = round2(Number(f.amount));
    if (!Number.isFinite(amount) || amount <= 0) return fail('Enter an amount above 0.');
    if (amount > 1000000000) return fail('That amount is too large.');
    const date = validDay(f.date) ? f.date : Store.todayKey();
    if (date > Store.todayKey()) return fail('That date is in the future.');
    const base = valueWithout(editId ? getMove(editId) : null);
    if (round2(base + (f.dir === 'in' ? amount : -amount)) < 0) return fail('The pot only holds ' + Money.fmt(Math.max(0, base)) + '.');
    return { ok: true, data: { date, amount, dir: f.dir } };
  }
  function addMove(f) {
    const c = cleanMove(f, '');
    if (!c.ok) return c;
    return Store.add(COL, c.data) ? { ok: true } : fail(SAVE_ERROR);
  }
  function updateMove(id, f) {
    if (!getMove(id)) return fail('Move not found.');
    const c = cleanMove(f, id);
    if (!c.ok) return c;
    return Store.update(COL, id, c.data) ? { ok: true } : fail(SAVE_ERROR);
  }
  function removeMove(id) {
    const m = getMove(id);
    if (!m) return fail('Move not found.');
    if (valueWithout(m) < 0) return fail('Deleting this would take the pot below 0. Update the pot value first.');
    return Store.remove(COL, id) ? { ok: true } : fail(SAVE_ERROR);
  }

  return { moves, getMove, net, gain, value, active, valueWithout, setValue, addMove, updateMove, removeMove };
})();
