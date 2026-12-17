/* LifeOS money-safe-ui.js: Safe to Spend card (Money screen and Today), savings goal, breakdown. */
window.MoneySafeUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const line = (label, value) => h('div', { class: 'cat-head' }, h('span', { text: label }), h('span', { text: value }));
  const signed = (n) => (n < 0 ? '− ' : '') + Money.fmt(Math.abs(n));

  /* ---------- savings goal ---------- */
  function openGoal() {
    const cur = MoneySafe.goal();
    const amt = MoneyPick.amount({ value: cur, chips: [100, 500, 1000, 2000, 5000], aria: 'Monthly savings goal in baht' });
    const m = UI.modal({
      title: '🏦 Savings goal',
      content: h('div', { class: 'stack' },
        h('p', { class: 'muted', text: 'How much would you like to put aside each month? It is set aside first, so it is never counted as spare money.' }),
        amt.el),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        cur ? UI.button('Remove goal', { onClick: () => { MoneySafe.setGoal(0); m.close(); UI.toast('Goal removed'); refresh(); } }) : null,
        UI.button('Save', {
          variant: 'primary',
          onClick: () => {
            if (!(amt.get() > 0)) { UI.toast('Enter an amount above 0, or use Remove goal.', { tone: 'danger' }); return; }
            if (QX.report(MoneySafe.setGoal(amt.get()), 'Goal saved')) { m.close(); refresh(); }
          }
        })
      ].filter(Boolean)
    });
  }

  /* ---------- how it is worked out ---------- */
  function openHow() {
    const c = MoneySafe.calc();
    const m = UI.modal({
      title: '🧮 How it is worked out',
      content: h('div', { class: 'stack' },
        line('💵 Income this month', Money.fmt(c.income)),
        c.debtIn > 0 ? line('🤝 Debts: money in', '+ ' + Money.fmt(c.debtIn)) : null,
        c.debtOut > 0 ? line('🤝 Debts: money out', '− ' + Money.fmt(c.debtOut)) : null,
        c.debtDue > 0 ? line('🙇 Debts to pay back this month', '− ' + Money.fmt(c.debtDue)) : null,
        line('🔁 Bills still to pay', '− ' + Money.fmt(c.bills)),
        line('🏦 Savings goal', '− ' + Money.fmt(c.savings)),
        line('💸 Spent so far', '− ' + Money.fmt(c.spent)),
        line('🌿 Left to spend', signed(c.left)),
        line('📆 Days left (today included)', '÷ ' + c.daysLeft),
        line('🛟 Safe to spend a day', Money.fmt(c.perDay)),
        h('p', { class: 'muted', text: 'It updates whenever you add an expense or income, or mark a bill paid. Skipped bills are not counted.' })),
      actions: [UI.button('Close', { variant: 'primary', onClick: () => m.close() })]
    });
  }

  /* ---------- cards ---------- */
  function setupCard() {
    return UI.card({ title: 'Safe to Spend', icon: '🛟' },
      h('p', { text: 'Add this month\'s income (allowance, salary, a gift) and I will work out how much you can spend each day.' }),
      gap(10),
      h('div', { class: 'btn-group' },
        UI.button('💵 Add income', { variant: 'primary', onClick: () => { location.hash = '#/money/income'; } }),
        UI.button('🏦 Savings goal', { onClick: openGoal })));
  }

  function mainCard(c) {
    const over = c.left <= 0;
    const goalText = c.savings > 0 ? '🏦 Savings goal: ' + Money.fmt(c.savings) : '🏦 Set a savings goal';
    return UI.card({ title: 'Safe to Spend', icon: '🛟', class: 'main-card' },
      over
        ? h('p', { class: 'next-text', text: '🌧️ Nothing spare this month' })
        : h('p', { class: 'money-total', text: Money.fmt(c.perDay) + ' a day' }),
      h('p', { class: 'muted', text: over
        ? 'Your income is already planned or spent. That happens. Free or cheap days help, and next month is a fresh start.'
        : 'For the next ' + plural(c.daysLeft, 'day') + ' (today included). ' + Money.fmt(c.left) + ' left in total.' }),
      gap(8),
      UI.progressBar(c.used),
      h('p', { class: 'task-sub muted', style: 'margin-top:6px', text: 'Spent, bills and savings so far, out of your income' }),
      gap(10),
      h('div', { class: 'btn-group' },
        UI.button('🧮 How it is worked out', { onClick: openHow }),
        UI.button(goalText, { onClick: openGoal })));
  }

  // For the Money > Spending screen. Only the current month gets one.
  function cardParts(ym) {
    if (ym !== Money.thisMonth()) return [];
    const c = MoneySafe.calc();
    return [c.hasIncome ? mainCard(c) : setupCard(), gap()];
  }

  // For Today. Nothing is shown until you have income this month.
  function todayCard() {
    const c = MoneySafe.calc();
    if (!c.hasIncome) return null;
    return UI.card({ title: 'Safe to Spend', icon: '🛟' },
      c.left > 0
        ? h('p', { class: 'money-total', text: Money.fmt(c.perDay) + ' a day' })
        : h('p', { class: 'next-text', text: '🌧️ Nothing spare this month' }),
      h('p', { class: 'muted', text: c.left > 0 ? plural(c.daysLeft, 'day') + ' left, today included.' : 'A fresh start next month.' }),
      gap(8),
      UI.button('💰 Open Money', { onClick: () => { location.hash = '#/money'; } }));
  }

  return { cardParts, todayCard };
})();