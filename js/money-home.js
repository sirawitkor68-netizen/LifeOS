/* LifeOS money-home.js: pieces of the Money screen: the 2x2 buttons, Needs attention, and Paid in full. */
window.MoneyHome = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const fmt = Money.fmt;
  const round2 = (n) => Math.round(n * 100) / 100;

  // p: a person from MoneyDebts.persons(). Everything they owe me is paid today and goes into the bank.
  async function paidInFull(p) {
    const ok = await UI.confirm({
      title: 'Mark as paid?',
      message: p.name + ' paid you ' + fmt(p.owed) + '. It goes into your bank.',
      confirmText: 'Yes, paid'
    });
    if (!ok) return;
    const res = MoneyDebts.payPerson(p.key, 'owed', p.owed, Store.todayKey());
    if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
    UI.toast('💸 ' + fmt(p.owed) + ' from ' + p.name + ' went into your bank', { tone: 'success', ms: 4000 });
    refresh();
  }

  function actionsParts(openAdd) {
    const b = (label, variant, fn) => UI.button(label, { variant, block: true, onClick: fn });
    return [h('div', { class: 'money-actions' },
      b('➕ Expense', 'primary', openAdd),
      b('🧾 Split a bill', '', () => MoneySplitUI.open()),
      b('💵 Income', '', () => MoneyPlanUI.openIncome()),
      b('📈 Move to pot', '', () => MoneyPotUI.openMove(null, 'in'))), gap()];
  }

  // Only appears when something is open.
  function attentionParts() {
    const owes = MoneyDebts.persons().filter((p) => p.open && p.owed > 0)
      .sort((a, b) => (a.nextDue || '9999').localeCompare(b.nextDue || '9999') || a.name.localeCompare(b.name));
    const mine = MoneyDebts.open('owe').filter((d) => {
      const s = MoneyDebts.dueInfo(d).state;
      return s === 'late' || s === 'soon';
    });
    if (!owes.length && !mine.length) return [];

    const kids = [];
    if (owes.length) {
      const total = round2(owes.reduce((n, p) => n + p.owed, 0));
      kids.push(h('p', { class: 'muted', text: fmt(total) + ' is waiting to come back to you.' }));
      owes.slice(0, 5).forEach((p) => kids.push(h('div', { class: 'task-row' },
        h('button', { type: 'button', class: 'task-main', onClick: () => MoneyDebtsUI.openPerson(p.key) },
          h('span', { class: 'task-title', text: '👤 ' + p.name }),
          h('span', { class: 'task-sub muted', text: 'owes you ' + fmt(p.owed) + (p.nextDue ? '  |  by ' + QX.fmtDay(p.nextDue) : '') })),
        h('button', { type: 'button', class: 'btn btn-sm', onClick: () => paidInFull(p) }, '✅ Paid in full'))));
      if (owes.length > 5) kids.push(UI.chip('See all in Debts (' + owes.length + ')', { onClick: () => { location.hash = '#/money/debts'; } }));
    }
    if (mine.length) {
      kids.push(h('div', { class: 'form-label', text: '🙇 You owe, due soon' }));
      mine.slice(0, 4).forEach((d) => {
        const i = MoneyDebts.dueInfo(d);
        const when = i.state === 'late' ? 'past ' + QX.fmtDay(d.due) : i.days === 0 ? 'due today' : 'due in ' + i.days + (i.days === 1 ? ' day' : ' days');
        kids.push(h('div', { class: 'task-row' },
          h('button', { type: 'button', class: 'task-main', onClick: () => MoneyDebtsUI.openDebt(d.id) },
            h('span', { class: 'task-title', text: '🙇 ' + d.person }),
            h('span', { class: 'task-sub muted', text: when })),
          h('span', { class: 'money-amt', text: fmt(MoneyDebts.left(d)) })));
      });
    }
    return [UI.card({ title: 'Needs attention', icon: '🔔' }, h('div', {}, kids)), gap()];
  }

  return { paidInFull, actionsParts, attentionParts };
})();
