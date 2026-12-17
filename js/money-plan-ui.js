/* LifeOS money-plan-ui.js: Money chip row, month switcher, Income screen, Budgets screen. */
window.MoneyPlanUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const block = (text, ...kids) => h('div', {}, h('div', { class: 'form-label', text }), kids);
  const TABS = [['spending', '💸 Spending', '#/money'], ['wallet', '🏦 Wallet', '#/money/wallet'], ['income', '💵 Income', '#/money/income'],
    ['budgets', '🎯 Budgets', '#/money/budgets'], ['bills', '🔁 Bills', '#/money/bills'], ['stats', '📊 Stats', '#/money/stats'], ['debts', '🤝 Debts', '#/money/debts']];

  function nav(active) {
    return h('div', { class: 'btn-group' }, TABS.map(([id, label, href]) => UI.chip(label, {
      active: active === id, onClick: () => { location.hash = href; }
    })));
  }

  function monthNav() {
    const ym = MoneyPlan.view();
    const btn = (label, aria, delta) => h('button', {
      type: 'button', class: 'btn month-btn', 'aria-label': aria,
      onClick: () => { MoneyPlan.setView(Money.addMonths(MoneyPlan.view(), delta)); refresh(); }
    }, label);
    return h('div', { class: 'month-nav' },
      btn('‹', 'Previous month', -1),
      h('div', { class: 'month-name', text: Money.monthLabel(ym) }),
      ym < Money.thisMonth() ? btn('›', 'Next month', 1) : h('span', { class: 'month-gap' }));
  }

  function stat(text, label) {
    return h('div', { class: 'stat' }, h('div', { class: 'stat-n sm', text }), h('div', { class: 'muted', text: label }));
  }

  // The "This month" card on the Spending screen. Empty list when the month has no income.
  function glanceParts(ym) {
    const inc = Money.sum(MoneyPlan.incomeIn(ym));
    if (!inc) return [];
    const spent = Money.sum(Money.inMonth(ym));
    const left = Math.round((inc - spent) * 100) / 100;
    return [UI.card({ title: 'This month', icon: '📊' },
      h('div', { class: 'stat-row' },
        stat(Money.fmt(inc), '💵 in'), stat(Money.fmt(spent), '💸 out'),
        stat(Money.fmt(Math.abs(left)), left >= 0 ? '🌿 left' : '🌧️ a bit over'))), gap()];
  }

  /* ---------- income ---------- */
  function openIncome(record) {
    const r = record || null;
    const last = Store.settings().lastIncomeSource;
    const st = {
      source: r ? MoneyPlan.sourceOf(r.source).id : (MoneyPlan.SOURCES.some((s) => s.id === last) ? last : 'allowance'),
      note: r && r.note ? r.note : '', noteOpen: !!(r && r.note)
    };
    const amt = MoneyPick.amount({ value: r ? r.amount : 0, chips: [100, 500, 1000, 5000, 10000], aria: 'Income in baht' });
    const date = MoneyPick.date({ value: r ? r.date : '' });
    const noteInput = h('input', { type: 'text', maxlength: 80, placeholder: 'e.g. Birthday money', 'aria-label': 'Note' });
    noteInput.value = st.note;
    noteInput.addEventListener('input', () => { st.note = noteInput.value; });
    const dyn = h('div', { class: 'stack' });

    function draw() {
      dyn.replaceChildren(
        block('Where from?', h('div', { class: 'btn-group' }, MoneyPlan.SOURCES.map((s) => UI.chip(s.emoji + ' ' + s.name, {
          active: st.source === s.id, onClick: () => { st.source = s.id; draw(); }
        })))),
        st.noteOpen
          ? block('Note', noteInput)
          : UI.chip('✍️ Add a note (optional)', { onClick: () => { st.noteOpen = true; draw(); setTimeout(() => noteInput.focus(), 30); } }));
    }

    function save() {
      const data = { amount: amt.get(), source: st.source, date: date.get(), note: st.note };
      const res = r ? MoneyPlan.updateIncome(r.id, data) : MoneyPlan.addIncome(data);
      if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
      Store.saveSettings({ lastIncomeSource: st.source });
      m.close();
      UI.toast(r ? 'Saved' : '💵 Income saved', { tone: 'success' });
      refresh();
    }
    async function remove() {
      const ok = await UI.confirm({ title: 'Delete this income?', message: Money.fmt(r.amount), confirmText: 'Delete', danger: true });
      if (!ok) return;
      if (MoneyPlan.removeIncome(r.id)) { m.close(); UI.toast('Deleted'); refresh(); }
    }

    draw();
    const m = UI.modal({
      title: r ? 'Edit income' : 'New income',
      content: h('div', { class: 'stack' }, block('How much? (baht)', amt.el), dyn, block('When?', date.el)),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        r ? UI.button('🗑️ Delete', { variant: 'danger', onClick: remove }) : null,
        UI.button(r ? 'Save' : 'Add income', { variant: 'primary', onClick: save })
      ].filter(Boolean)
    });
  }

  function incomeRow(r) {
    const s = MoneyPlan.sourceOf(r.source);
    return h('div', { class: 'task-row' },
      h('button', { type: 'button', class: 'task-main', onClick: () => openIncome(r) },
        h('span', { class: 'task-title', text: s.emoji + ' ' + (r.note || s.name) }),
        r.note ? h('span', { class: 'task-sub muted', text: s.name }) : null),
      h('span', { class: 'money-amt', text: '+' + Money.fmt(r.amount) }));
  }

  function renderIncome(root) {
    const ym = MoneyPlan.view();
    const list = MoneyPlan.incomeIn(ym);
    root.append(
      UI.pageHeader('Income', 'Money coming in'), nav('income'), gap(),
      UI.button('➕ Add income', { variant: 'primary', block: true, onClick: () => openIncome() }),
      gap(), monthNav(), gap());

    if (!list.length) {
      root.append(UI.card({}, UI.emptyState({
        mark: '💵', title: 'No income in ' + Money.monthLabel(ym), message: 'Add allowance, salary or a gift in 3 taps.',
        actionLabel: '➕ Add income', onAction: () => openIncome()
      })));
      return;
    }

    const map = new Map();
    list.forEach((r) => {
      const s = MoneyPlan.sourceOf(r.source);
      const e = map.get(s.id) || { s, total: 0 };
      e.total += Number(r.amount) || 0;
      map.set(s.id, e);
    });
    const total = Money.sum(list);
    const days = [];
    Money.byDay(list).forEach((d) => {
      days.push(h('div', { class: 'day-head' }, h('span', { text: Money.dayLabel(d.date) }), h('span', { text: Money.fmt(d.total) })));
      d.items.forEach((r) => days.push(incomeRow(r)));
    });

    root.append(
      UI.card({ title: 'Received', icon: '💵' },
        h('p', { class: 'money-total', text: Money.fmt(total) }),
        h('p', { class: 'muted', text: plural(list.length, 'entry').replace('entrys', 'entries') })),
      gap(),
      UI.card({ title: 'By source', icon: '🗂️' }, h('div', {}, [...map.values()].sort((a, b) => b.total - a.total).map((e) => h('div', { class: 'cat-row' },
        h('div', { class: 'cat-head' }, h('span', { text: e.s.emoji + ' ' + e.s.name }), h('span', { text: Money.fmt(e.total) })),
        UI.progressBar(e.total / total))))),
      gap(),
      UI.card({ title: 'Day by day', icon: '📅' }, h('div', {}, days)));
  }

  /* ---------- budgets ---------- */
  function openBudget(cat) {
    const cur = MoneyPlan.budgetOf(cat.id);
    const amt = MoneyPick.amount({ value: cur, chips: [100, 500, 1000, 2000], aria: 'Monthly budget in baht' });
    const m = UI.modal({
      title: cat.emoji + ' Budget for ' + cat.name,
      content: h('div', { class: 'stack' },
        h('p', { class: 'muted', text: 'A gentle limit per month. It stays the same every month until you change it.' }),
        amt.el),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        cur ? UI.button('Remove budget', { onClick: () => { MoneyPlan.setBudget(cat.id, 0); m.close(); UI.toast('Budget removed'); refresh(); } }) : null,
        UI.button('Save', {
          variant: 'primary',
          onClick: () => {
            if (!(amt.get() > 0)) { UI.toast('Enter an amount above 0, or use Remove budget.', { tone: 'danger' }); return; }
            if (QX.report(MoneyPlan.setBudget(cat.id, amt.get()), 'Budget saved')) { m.close(); refresh(); }
          }
        })
      ].filter(Boolean)
    });
  }

  function budgetRow(r) {
    const kids = [h('div', { class: 'cat-head' },
      h('span', { text: r.cat.emoji + ' ' + r.cat.name }),
      h('span', { text: r.budget > 0 ? Money.fmt(r.spent) + ' / ' + Money.fmt(r.budget) : Money.fmt(r.spent) }))];
    if (r.budget > 0) {
      kids.push(UI.progressBar(r.spent / r.budget),
        h('div', { class: 'task-sub', style: r.over ? 'color:var(--warn)' : null, text: r.over ? '🌦️ A little over: ' + Money.fmt(-r.left) : '🌿 ' + Money.fmt(r.left) + ' left' }));
    } else {
      kids.push(h('div', { class: 'task-sub muted', text: 'No budget. Tap to set one.' }));
    }
    return h('div', { class: 'task-row' }, h('button', { type: 'button', class: 'task-main', onClick: () => openBudget(r.cat) }, kids));
  }

  function renderBudgets(root) {
    const ym = MoneyPlan.view();
    const rows = MoneyPlan.budgetRows(ym);
    const t = MoneyPlan.budgetTotals(ym);

    root.append(UI.pageHeader('Budgets', 'Gentle limits, not rules'), nav('budgets'), gap(), monthNav(), gap());

    if (t.count) {
      const diff = Math.round((t.planned - t.spent) * 100) / 100;
      root.append(UI.card({ title: 'All budgets together', icon: '🎯' },
        h('p', { class: 'next-text', text: Money.fmt(t.spent) + ' / ' + Money.fmt(t.planned) }),
        UI.progressBar(t.planned ? t.spent / t.planned : 0),
        h('p', { class: 'muted', style: 'margin-top:8px', text: diff >= 0 ? '🌿 ' + Money.fmt(diff) + ' left across your budgets' : '🌦️ A little over: ' + Money.fmt(-diff) + '. That happens.' })), gap());
    } else {
      root.append(UI.card({ title: 'Budgets', icon: '🎯' },
        h('p', { text: 'A budget is a gentle monthly limit for a category. Tap a category below to set one, or let me suggest some from last month.' })), gap());
    }

    root.append(
      UI.card({ title: 'Categories', icon: '🗂️' }, h('div', {}, rows.map(budgetRow))),
      gap(),
      UI.button('✨ Suggest from last month', {
        block: true,
        onClick: () => {
          const res = MoneyPlan.suggest();
          if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
          if (!res.count) { UI.toast('Nothing to suggest: no new spending last month.'); return; }
          UI.toast('✨ Set ' + plural(res.count, 'budget') + ' from last month', { tone: 'success' });
          refresh();
        }
      }),
      h('p', { class: 'muted', style: 'margin-top:8px', text: 'Suggestions only fill categories that have no budget yet, rounded up to the next 100.' }));
  }

  return { nav, monthNav, glanceParts, renderIncome, renderBudgets, openIncome };
})();