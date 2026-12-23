/* LifeOS money-pot-ui.js: the "My assets" card (bottom of Money), moving money to and from the pot, pot value. */
window.MoneyPotUI = (() => {
  'use strict';
  const { h } = UI;
  const P = MoneyPot;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const fmt = Money.fmt;
  const round2 = (n) => Math.round(n * 100) / 100;
  const signed = (n) => (n < 0 ? '− ' : '') + fmt(Math.abs(n));
  const line = (label, value) => h('div', { class: 'cat-head' }, h('span', { text: label }), h('span', { text: value }));
  const field = (label, el) => h('div', {}, h('div', { class: 'form-label', text: label }), el);

  /* ---------- move money (rec: a move to edit, or null; dir: 'in' or 'out' for a new one) ---------- */
  function openMove(rec, dirArg) {
    const dir = rec ? rec.dir : dirArg;
    const into = dir === 'in';
    const room = P.valueWithout(rec);
    if (!rec && !into && room <= 0) { UI.toast('The pot is empty.'); return; }

    const amt = MoneyPick.amount({ value: rec ? rec.amount : 0, chips: [500, 1000, 5000, 10000], aria: 'Amount in baht' });
    const when = MoneyPick.date({ value: rec ? rec.date : Store.todayKey() });
    const all = !into && room > 0 ? UI.chip('All of it ' + fmt(room), { onClick: () => amt.set(room) }) : null;

    const m = UI.modal({
      title: rec ? 'Edit pot move' : (into ? '📈 Move to the pot' : '🏦 Move back to bank'),
      content: h('div', { class: 'stack' },
        h('p', { class: 'muted', text: into
          ? 'This takes money out of your bank and puts it in the pot. It is not spending.'
          : 'This takes money out of the pot and puts it back in your bank.' }),
        field('How much? (baht)', amt.el), all,
        field('When?', when.el)),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        rec ? UI.button('🗑️ Delete', {
          variant: 'danger',
          onClick: async () => {
            const ok = await UI.confirm({ title: 'Delete this move?', message: fmt(rec.amount), confirmText: 'Delete', danger: true });
            if (!ok) return;
            if (QX.report(P.removeMove(rec.id), 'Deleted')) { m.close(); refresh(); }
          }
        }) : null,
        UI.button(rec ? 'Save' : 'Move', {
          variant: 'primary',
          onClick: () => {
            const f = { dir, amount: amt.get(), date: when.get() };
            const res = rec ? P.updateMove(rec.id, f) : P.addMove(f);
            if (QX.report(res, into ? 'Moved to the pot' : 'Moved back to bank')) { m.close(); refresh(); }
          }
        })
      ].filter(Boolean)
    });
  }

  /* ---------- type the pot's value ---------- */
  function openValue() {
    const input = h('input', { type: 'number', inputmode: 'decimal', min: 0, step: 'any', class: 'amount-input', 'aria-label': 'Pot value in baht', placeholder: '0' });
    if (P.active()) input.value = String(P.value());
    const m = UI.modal({
      title: '📈 Pot value',
      content: h('div', { class: 'stack' },
        h('p', { class: 'muted', text: 'Type what the pot is worth right now. The difference from the money you put in shows as a gain or loss. Your bank is not changed.' }),
        field('Worth now (baht)', input)),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        UI.button('Save', {
          variant: 'primary',
          onClick: () => {
            if (input.value.trim() === '') { UI.toast('Enter a number, or 0 for an empty pot.', { tone: 'danger' }); return; }
            if (QX.report(P.setValue(input.value), 'Pot value saved')) { m.close(); refresh(); }
          }
        })
      ]
    });
  }

  /* ---------- the card at the bottom of Money ---------- */
  function assetsParts() {
    const bank = MoneyLedger.balance();
    const pot = P.value();
    const owed = MoneyCard.owed();
    const total = round2(bank + pot);
    const g = P.gain();

    const buttons = [UI.button('📈 Move to pot', { variant: 'primary', onClick: () => openMove(null, 'in') })];
    if (pot > 0) buttons.push(UI.button('🏦 Move back to bank', { onClick: () => openMove(null, 'out') }));
    buttons.push(UI.button(P.active() ? '✏️ Set pot value' : '✏️ Set what the pot is worth', { onClick: openValue }));

    const card = UI.card({ title: 'My assets', icon: '📈' },
      h('p', { class: 'money-total', text: signed(total) }),
      h('p', { class: 'muted', text: 'Bank plus stock pot.' }),
      h('div', {},
        line('🏦 Bank', signed(bank)),
        line('📈 Stock pot', fmt(pot)),
        owed > 0 ? line('💳 Card owed', '− ' + fmt(owed)) : null,
        owed > 0 ? line('⚖️ After card owed', signed(round2(total - owed))) : null),
      P.active() ? h('p', { class: 'task-sub muted', style: 'margin-top:6px', text: 'Put in so far ' + fmt(P.net()) + '  |  ' + (g >= 0 ? 'Up ' : 'Down ') + fmt(Math.abs(g)) }) : null,
      h('p', { class: 'task-sub muted', text: 'Money in the pot is not counted in Can still spend.' }),
      gap(10),
      h('div', { class: 'btn-group' }, buttons));
    return [card, gap()];
  }

  return { assetsParts, openMove, openValue };
})();
