/* LifeOS money-wallet-ui.js: Money > Wallet. Balance, what is coming, in and out, and every transaction. */
window.MoneyWalletUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const fmt = Money.fmt;
  const round2 = (n) => Math.round(n * 100) / 100;
  const signed = (n) => (n < 0 ? '− ' : '') + fmt(Math.abs(n));
  const plus = (n) => (n < 0 ? '− ' : '+ ') + fmt(Math.abs(n));
  const line = (label, value) => h('div', { class: 'cat-head' }, h('span', { text: label }), h('span', { text: value }));
  const lines = (rows) => rows.filter((r) => r[1] > 0).map((r) => line(r[0], fmt(r[1])));

  const FILTERS = [['all', 'All'], ['spending', '💸 Spending'], ['income', '💵 Income'], ['debts', '🤝 Debts'], ['bills', '🔁 Bills']];
  const KINDS = {
    all: null, spending: ['expense', 'bill'], income: ['income'],
    debts: ['borrow', 'lend', 'repay', 'received'], bills: ['bill']
  };
  let filter = 'all';
  window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/money')) filter = 'all'; });

  /* ---------- starting balance ---------- */
  function openOpening() {
    const amt = MoneyPick.amount({ value: MoneyLedger.opening(), chips: [100, 500, 1000, 5000, 10000], aria: 'Starting balance in baht' });
    const m = UI.modal({
      title: '🏦 Starting balance',
      content: h('div', { class: 'stack' },
        h('p', { class: 'muted', text: 'How much money did you have (cash and bank) before you started adding things here? Your balance is this amount plus everything in the list.' }),
        amt.el),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        UI.button('Save', {
          variant: 'primary',
          onClick: () => { if (QX.report(MoneyLedger.setOpening(amt.get()), 'Starting balance saved')) { m.close(); refresh(); } }
        })
      ]
    });
  }

  /* ---------- cards ---------- */
  function balanceCard() {
    const b = MoneyLedger.balance();
    const none = !MoneyLedger.hasOpening();
    const text = b < 0
      ? '🌦️ Below zero. If that looks wrong, set your starting balance.'
      : none
        ? 'Counted from the first thing you added. Set your starting balance so it matches your real wallet.'
        : 'Starting balance ' + fmt(MoneyLedger.opening()) + ' plus everything below.';
    return UI.card({ title: 'Cash balance', icon: '💵' },
      h('p', { class: 'money-total', text: signed(b) }),
      h('p', { class: 'muted', text }),
      gap(8),
      UI.button(none ? '🏦 Set starting balance' : '✏️ Change starting balance', { onClick: openOpening }));
  }

  function comingCard() {
    const ym = Money.thisMonth();
    const b = MoneyLedger.balance();
    const bills = MoneyPlan.billTotals().left;
    const owe = MoneyLedger.dueByMonthEnd(ym, 'owe');
    const owed = MoneyLedger.dueByMonthEnd(ym, 'owed');
    if (!bills && !owe && !owed) return null;
    const after = round2(b - bills - owe);
    return UI.card({ title: 'Coming up this month', icon: '🔮' },
      h('div', {},
        line('💵 Cash now', signed(b)),
        bills > 0 ? line('🔁 Bills still to pay', '− ' + fmt(bills)) : null,
        owe > 0 ? line('🙇 Debts to pay back', '− ' + fmt(owe)) : null,
        line((after >= 0 ? '🌿' : '🌦️') + ' After those', signed(after))),
      owed > 0 ? h('p', { class: 'muted', style: 'margin-top:8px', text: '🤝 ' + fmt(owed) + ' is due back to you this month. It is not counted until it arrives.' }) : null);
  }

  function flowCard(ym) {
    const f = MoneyLedger.flows(ym);
    if (!f.in && !f.out) {
      return UI.card({ title: 'In and out', icon: '🔄' }, h('p', { class: 'muted', text: 'Nothing moved in ' + Money.monthLabel(ym) + '.' }));
    }
    return UI.card({ title: 'In and out', icon: '🔄' },
      h('div', { class: 'form-label', text: '⬇️ Money in' }),
      h('div', {}, lines([['💵 Income', f.income], ['🙇 Borrowed', f.borrowed], ['🤝 Paid back to me', f.received], ['📈 Back from the pot', f.potout]])),
      line('Total in', fmt(f.in)),
      gap(10),
      h('div', { class: 'form-label', text: '⬆️ Money out' }),
      h('div', {}, lines([['💸 Spent', f.spent], ['🤝 Lent', f.lent], ['🙇 Paid back by me', f.repaid], ['💳 Paid card bill', f.cardpaid], ['📈 Moved to the pot', f.potin]])),
      f.bills > 0 ? h('div', { class: 'task-sub muted', text: 'Spent includes bills: ' + fmt(f.bills) }) : null,
      line('Total out', fmt(f.out)),
      gap(10),
      line(f.net >= 0 ? '🌿 More in than out' : '🌦️ More out than in', fmt(Math.abs(f.net))));
  }

  function positionCard() {
    const p = MoneyLedger.position();
    return UI.card({ title: 'What I really have', icon: '⚖️' },
      h('div', {},
        line('💵 Cash', signed(p.cash)),
        line('🤝 Owed to me (receivable)', '+ ' + fmt(p.receivable)),
        p.pot > 0 ? line('📈 Stock pot', '+ ' + fmt(p.pot)) : null,
        line('Total assets', signed(p.assets)),
        line('🙇 I owe (payable)', '− ' + fmt(p.payable)),
        p.card > 0 ? line('💳 Owed on the card', '− ' + fmt(p.card)) : null,
        line('⚖️ Net worth', signed(p.equity))),
      h('p', { class: 'muted', style: 'margin-top:8px', text: 'Lending or borrowing cash moves money between cash and owed, so your net worth stays the same. Only spending, income and debts on account change it.' }));
  }

  /* ---------- the list ---------- */
  function open(e) {
    if (e.kind === 'expense') {
      const r = Money.get(e.ref);
      if (r) MoneyForm.open({ record: r, onDone: refresh });
    } else if (e.kind === 'bill') {
      const r = Money.get(e.ref);
      if (r && MoneyPlan.getBill(r.billId)) MoneyBillsUI.openBill(r.billId);
      else if (r) MoneyForm.open({ record: r, onDone: refresh });
    } else if (e.kind === 'potin' || e.kind === 'potout') {
      MoneyPotUI.openMove(MoneyPot.getMove(e.ref));
    } else if (e.kind === 'cardpay') {
      MoneyCardUI.openPay(MoneyCard.getPay(e.ref));
    } else if (e.kind === 'income') {
      const r = MoneyPlan.getIncome(e.ref);
      if (r) MoneyPlanUI.openIncome(r);
    } else {
      MoneyDebtsUI.openPerson(e.ref);
    }
  }

  function row(e) {
    return h('div', { class: 'task-row' },
      h('button', { type: 'button', class: 'task-main', onClick: () => open(e) },
        h('span', { class: 'task-title', text: e.emoji + ' ' + e.title }),
        h('span', { class: 'task-sub muted', text: e.sub })),
      h('div', { style: 'text-align:right' },
        h('div', { class: 'money-amt', style: e.delta > 0 ? 'color:var(--ok)' : null, text: e.delta === 0 ? fmt(e.memo || 0) : plus(e.delta) }),
        h('div', { class: 'task-sub muted', text: e.delta === 0 ? (e.card ? '💳 On the card, bank unchanged' : '🧾 On account, no cash moved') : 'Cash ' + signed(e.balance) })));
  }

  function activityCard(ym) {
    const kinds = KINDS[filter];
    const chips = h('div', { class: 'btn-group' }, FILTERS.map(([id, label]) => UI.chip(label, {
      active: filter === id, onClick: () => { filter = id; refresh(); }
    })));
    const all = MoneyLedger.entries().filter((e) => String(e.date).startsWith(ym) && (!kinds || kinds.includes(e.kind))).reverse();
    if (!all.length) {
      return UI.card({ title: 'Everything that happened', icon: '🧾' }, chips, gap(8),
        h('p', { class: 'muted', text: 'Nothing here for ' + Money.monthLabel(ym) + '.' }));
    }

    const list = all.slice(0, 120);
    const days = [];
    list.forEach((e) => {
      let d = days[days.length - 1];
      if (!d || d.date !== e.date) { d = { date: e.date, net: 0, items: [] }; days.push(d); }
      d.net += e.delta;
      d.items.push(e);
    });
    const kids = [];
    days.forEach((d) => {
      kids.push(h('div', { class: 'day-head' }, h('span', { text: Money.dayLabel(d.date) }), h('span', { text: plus(round2(d.net)) })));
      d.items.forEach((e) => kids.push(row(e)));
    });

    return UI.card({ title: 'Everything that happened', icon: '🧾' }, chips, gap(8), h('div', {}, kids),
      all.length > list.length ? h('p', { class: 'muted', text: 'Showing the latest ' + list.length + ' of ' + all.length + '.' }) : null,
      h('p', { class: 'muted', style: 'margin-top:8px', text: 'Tap a row to open it. The balance shown is what you had after that entry.' }));
  }

  function settingCard() {
    const on = MoneySafe.debtsOn();
    return UI.card({ title: 'Linked to Safe to Spend', icon: '🔗' },
      h('p', { class: 'muted', text: on
        ? 'Cash from debts is part of Safe to Spend: cash you borrow adds to it, cash you lend or pay back lowers it, and debts you owe that are due this month are set aside. Borrowed money is not income, so turn this off if you want to be careful.'
        : 'Safe to Spend uses only your income, bills and savings. Debts still show in your cash balance but are not counted there.' }),
      gap(8),
      UI.chip(on ? '✅ Debts count in Safe to Spend' : '⬜ Debts do not count', {
        onClick: () => { MoneySafe.setDebtsOn(!on); refresh(); }
      }));
  }

  /* ---------- screens ---------- */
  // A small balance card at the top of Money > Spending (current month only).
  function balanceParts(ym) {
    if (ym !== Money.thisMonth()) return [];
    if (!MoneyLedger.hasOpening() && !MoneyLedger.entries().length) return [];
    return [UI.card({ title: 'Cash balance', icon: '💵' },
      h('p', { class: 'money-total', text: signed(MoneyLedger.balance()) }),
      h('p', { class: 'muted', text: 'Real cash only. Debts on account are not counted.' }),
      gap(8),
      UI.button('🏦 Open wallet', { onClick: () => { location.hash = '#/money/wallet'; } })), gap()];
  }

  function render(root) {
    const ym = MoneyPlan.view();
    root.append(UI.pageHeader('Wallet', 'Every baht in one place'), MoneyPlanUI.nav('wallet'), gap(), balanceCard(), gap(), positionCard(), gap());
    if (ym === Money.thisMonth()) {
      const c = comingCard();
      if (c) root.append(c, gap());
    }
    root.append(MoneyPlanUI.monthNav(), gap(), flowCard(ym), gap(), activityCard(ym), gap(), settingCard());
  }

  return { render, balanceParts };
})();