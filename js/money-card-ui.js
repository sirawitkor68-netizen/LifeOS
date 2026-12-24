/* LifeOS money-card-ui.js: the "Can still spend" card, accounts setup, and Pay card. */
window.MoneyCardUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const fmt = Money.fmt;
  const signed = (n) => (n < 0 ? '− ' : '') + fmt(Math.abs(n));
  const field = (label, el) => h('div', {}, h('div', { class: 'form-label', text: label }), el);
  const numInput = (value, aria) => {
    const el = h('input', { type: 'number', inputmode: 'decimal', min: 0, step: 'any', class: 'amount-input', 'aria-label': aria, placeholder: '0' });
    if (value !== '' && value !== null && value !== undefined) el.value = String(value);
    return el;
  };
  const read = (el) => (el.value.trim() === '' ? null : Number(el.value));

  /* ---------- my accounts ---------- */
  function openSetup() {
    const p = MoneyCard.position();
    const bank = numInput(MoneyLedger.hasOpening() ? p.bank : '', 'Bank balance now in baht');
    const limit = numInput(p.limit, 'Card limit in baht');
    const owed = numInput(p.set ? p.owed : '', 'Owed on the card now in baht');
    const m = UI.modal({
      title: '⚙️ My accounts',
      content: h('div', { class: 'stack' },
        h('p', { class: 'muted', text: 'Type what is true right now. From here on, every expense you add updates these numbers, so you never enter anything twice.' }),
        field('🏦 Bank balance now (baht)', bank),
        field('💳 Card limit (baht)', limit),
        field('💳 Used on the card so far this month (baht)', owed)),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        UI.button('Save', {
          variant: 'primary',
          onClick: () => {
            const res = MoneyCard.setup({ bankNow: read(bank), limit: read(limit), owedNow: read(owed) });
            if (QX.report(res, 'Accounts saved')) { m.close(); refresh(); }
          }
        })
      ]
    });
  }

  /* ---------- pay the card from the bank (rec: a payment to edit, or null) ---------- */
  function openPay(rec) {
    const most = Math.round((MoneyCard.owed() + (rec ? Number(rec.amount) : 0)) * 100) / 100;
    if (!rec && most <= 0) { UI.toast('The card does not owe anything right now.'); return; }
    const amount = numInput(rec ? rec.amount : '', 'Amount paid to the card in baht');
    const today = Store.todayKey();
    const date = h('input', { type: 'date', max: today, value: rec ? rec.date : today, 'aria-label': 'Date paid' });
    const set = (n) => { amount.value = String(n); };
    const chips = h('div', { class: 'btn-group' },
      UI.chip('Full amount ' + fmt(most), { onClick: () => set(most) }),
      [1000, 5000, 10000].filter((n) => n < most).map((n) => UI.chip(fmt(n), { onClick: () => set(n) })));

    const m = UI.modal({
      title: rec ? 'Edit card payment' : '💳 Pay card from bank',
      content: h('div', { class: 'stack' },
        h('p', { class: 'muted', text: 'This moves money from your bank to the card. It is not spending, so your spending totals do not change.' }),
        field('How much? (baht)', amount), chips,
        field('When?', date)),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        rec ? UI.button('🗑️ Delete', {
          variant: 'danger',
          onClick: async () => {
            const ok = await UI.confirm({ title: 'Delete this card payment?', message: fmt(rec.amount), confirmText: 'Delete', danger: true });
            if (!ok) return;
            if (MoneyCard.removePay(rec.id)) { m.close(); UI.toast('Deleted'); refresh(); }
          }
        }) : null,
        UI.button(rec ? 'Save' : 'Pay card', {
          variant: 'primary',
          onClick: () => {
            const f = { amount: amount.value, date: date.value };
            const res = rec ? MoneyCard.updatePay(rec.id, f) : MoneyCard.addPay(f);
            if (QX.report(res, 'Card payment saved')) { m.close(); refresh(); }
          }
        })
      ].filter(Boolean)
    });
  }

  /* ---------- the headline card ---------- */
  const tile = (text, label) => h('div', { class: 'stat' }, h('div', { class: 'stat-n sm', text }), h('div', { class: 'muted', text: label }));

  function headlineParts() {
    const p = MoneyCard.position();
    const needsSetup = !p.set || !MoneyLedger.hasOpening();
    const state = p.ratio >= 0.9 ? ' eat-over' : p.ratio >= 0.75 ? ' eat-close' : '';
    const card = UI.card({ title: 'Can still spend', icon: '💰', class: 'main-card' },
      h('p', { class: 'money-total', text: signed(p.spendable) }),
      h('div', { class: 'stat-row' }, tile(signed(p.bank), '🏦 Bank'), tile(fmt(Math.max(0, p.left)), '💳 Card left')),
      h('div', { class: 'eat-bar' + state }, UI.progressBar(Math.min(1, p.ratio))),
      h('p', { class: 'task-sub muted', text: '💳 Used this month: ' + fmt(p.owed) + ' of ' + fmt(p.limit) + '. The card starts again on the 1st.' }),
      p.over ? h('p', { class: 'eat-red', text: '💳 Over the card limit by ' + fmt(-p.left) }) : null,
      !p.over && p.ratio >= 0.9 ? h('p', { class: 'eat-red', text: '💳 Card almost full: ' + fmt(Math.max(0, p.left)) + ' left this month' }) : null,
      needsSetup ? h('p', { class: 'muted', text: 'Set up your accounts so these numbers match your real bank and card.' }) : null,
      gap(10),
      UI.button(needsSetup ? '⚙️ Set up accounts' : '⚙️ Change accounts', { onClick: openSetup }));
    return [card, gap()];
  }

  return { headlineParts, openSetup, openPay };
})();
