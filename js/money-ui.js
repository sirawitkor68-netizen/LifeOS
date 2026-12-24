/* LifeOS money-ui.js: Money screen (month, summary, categories, days) and the categories screen. */
window.MoneyUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  let ym = null;                                   // the month on screen
  let nc = { emoji: '🏷️', name: '' };              // the "own category" form
  window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/money')) ym = null; });

  const openAdd = () => MoneyForm.open({ onDone: refresh });
  const edit = (r) => MoneyForm.open({ record: r, onDone: refresh });

  /* ---------- pieces ---------- */
  function monthNav() {
    const btn = (label, aria, delta) => h('button', {
      type: 'button', class: 'btn month-btn', 'aria-label': aria,
      onClick: () => { ym = MoneyPlan.setView(Money.addMonths(ym, delta)); refresh(); }
    }, label);
    return h('div', { class: 'month-nav' },
      btn('‹', 'Previous month', -1),
      h('div', { class: 'month-name', text: Money.monthLabel(ym) }),
      ym < Money.thisMonth() ? btn('›', 'Next month', 1) : h('span', { class: 'month-gap' }));
  }

  function summaryCard(list) {
    const total = Money.sum(list);
    const avg = list.length ? '  |  about ' + Money.fmt(Math.round(total / Money.dayCount(ym))) + ' a day' : '';
    return UI.card({ title: 'Spent', icon: '💸' },
      h('p', { class: 'money-total', text: Money.fmt(total) }),
      h('p', { class: 'muted', text: plural(list.length, 'expense') + avg }));
  }

  function categoryCard(list) {
    const total = Money.sum(list);
    const rows = Money.byCategory(list).map((e) => h('div', { class: 'cat-row' },
      h('div', { class: 'cat-head' }, h('span', { text: e.cat.emoji + ' ' + e.cat.name }), h('span', { text: Money.fmt(e.total) })),
      UI.progressBar(e.total / total),
      h('div', { class: 'task-sub muted', text: Math.round((e.total / total) * 100) + '%  |  ' + plural(e.count, 'time') })));
    return UI.card({ title: 'By category', icon: '🗂️' }, h('div', {}, rows));
  }

  function row(r) {
    const c = Money.catOf(r.cat);
    return h('div', { class: 'task-row' },
      h('button', { type: 'button', class: 'task-main', onClick: () => edit(r) },
        h('span', { class: 'task-title', text: c.emoji + ' ' + (r.note || c.name) }),
        r.note ? h('span', { class: 'task-sub muted', text: c.name }) : null),
      h('span', { class: 'money-amt', text: Money.fmt(r.amount) }));
  }

  function daysCard(list) {
    const kids = [];
    Money.byDay(list).forEach((d) => {
      kids.push(h('div', { class: 'day-head' }, h('span', { text: Money.dayLabel(d.date) }), h('span', { text: Money.fmt(d.total) })));
      d.items.forEach((r) => kids.push(row(r)));
    });
    return UI.card({ title: 'Day by day', icon: '📅' }, h('div', {}, kids));
  }

  /* ---------- Money screen ---------- */
  let showDays = false;
  let showAssets = false;

  function renderMain(root) {
    ym = MoneyPlan.view();
    const list = Money.inMonth(ym);
    const safe = ym === Money.thisMonth() && MoneySafe.calc().hasIncome ? MoneySafeUI.cardParts(ym) : [];

    root.append(
      UI.pageHeader('Money', 'Small taps, clear picture'),
      ...MoneyCardUI.headlineParts(),
      ...MoneyHome.actionsParts(openAdd),
      ...MoneyHome.attentionParts(),
      MoneyPlanUI.nav('spending'), gap(), ...safe, monthNav(), gap());

    if (!list.length) {
      root.append(UI.card({}, UI.emptyState({
        mark: '💸', title: 'Nothing spent in ' + Money.monthLabel(ym),
        message: 'Add an expense in 3 taps.',
        actionLabel: '➕ Add expense', onAction: openAdd
      })), gap());
    } else {
      root.append(summaryCard(list), gap(), categoryCard(list), gap());
      if (showDays) {
        root.append(daysCard(list), gap(8), UI.button('🔼 Hide day by day', { block: true, onClick: () => { showDays = false; refresh(); } }));
      } else {
        root.append(UI.button('📅 Show day by day (' + Money.byDay(list).length + ' days)', { block: true, onClick: () => { showDays = true; refresh(); } }));
      }
      root.append(gap());
    }

    root.append(...MoneySplitUI.listParts(),
      h('div', { class: 'money-actions' },
        UI.button('🏷️ My categories', { block: true, onClick: () => { location.hash = '#/money/categories'; } }),
        UI.button('📈 Whole-app stats', { block: true, onClick: () => { location.hash = '#/money/life'; } })),
      gap());

    if (showAssets) {
      root.append(...MoneyPotUI.assetsParts(), UI.button('🔼 Hide assets', { block: true, onClick: () => { showAssets = false; refresh(); } }));
    } else {
      const total = Math.round((MoneyLedger.balance() + MoneyPot.value()) * 100) / 100;
      root.append(UI.button('📈 My assets: ' + Money.fmt(total) + '  (tap to open)', { block: true, onClick: () => { showAssets = true; refresh(); } }));
    }
  }

  /* ---------- categories screen ---------- */
  async function removeCat(c) {
    const ok = await UI.confirm({
      title: 'Remove "' + c.name + '"?',
      message: 'Expenses in it are not deleted. They move to "Other".',
      confirmText: 'Remove', danger: true
    });
    if (!ok) return;
    if (QX.report(Money.removeCat(c.id), 'Removed')) refresh();
  }

  function renderCats(root) {
    const have = new Set(Money.cats().map((c) => c.name.toLowerCase()));
    const sugg = Money.SUGGESTED.filter((s) => !have.has(s.name.toLowerCase()));

    root.append(QX.backLink('#/money', '‹ Money'), UI.pageHeader('Categories', 'Add your own in one tap'));

    root.append(UI.card({ title: 'Your categories', icon: '🏷️' },
      h('div', {}, Money.cats().map((c) => h('div', { class: 'task-row' },
        h('span', { class: 'task-title', text: c.emoji + ' ' + c.name }),
        h('span', { class: 'spacer' }),
        Money.isCustom(c.id)
          ? h('button', { type: 'button', class: 'btn btn-sm', 'aria-label': 'Remove ' + c.name, onClick: () => removeCat(c) }, '🗑️ Remove')
          : h('span', { class: 'task-sub muted', text: 'built in' }))))), gap());

    if (sugg.length) {
      root.append(UI.card({ title: 'Tap to add', icon: '✨' },
        h('div', { class: 'btn-group' }, sugg.map((s) => UI.chip(s.emoji + ' ' + s.name, {
          onClick: () => { if (QX.report(Money.addCat(s.emoji, s.name), 'Added')) refresh(); }
        })))), gap());
    }

    const nameInput = h('input', { type: 'text', maxlength: 16, placeholder: 'e.g. Skincare', 'aria-label': 'Category name' });
    nameInput.value = nc.name;
    nameInput.addEventListener('input', () => { nc.name = nameInput.value; });

    root.append(UI.card({ title: 'Make my own', icon: '✍️' },
      h('div', { class: 'stack' },
        h('div', { class: 'form-label', text: 'Pick an emoji' }),
        h('div', { class: 'btn-group' }, Money.EMOJIS.map((e) => UI.chip(e, {
          active: nc.emoji === e, onClick: () => { nc.emoji = e; refresh(); }
        }))),
        h('div', { class: 'form-label', text: 'Name' }),
        nameInput,
        UI.button('➕ Add category', {
          variant: 'primary',
          onClick: () => {
            if (QX.report(Money.addCat(nc.emoji, nc.name), 'Category added')) { nc = { emoji: '🏷️', name: '' }; refresh(); }
          }
        }))));
  }

  function render(root, params) {
    const sub = params && params[0];
    if (sub === 'categories') renderCats(root);
    else if (sub === 'income') MoneyPlanUI.renderIncome(root);
    else if (sub === 'budgets') MoneyPlanUI.renderBudgets(root);
    else if (sub === 'bills') renderMain(root);
    else if (sub === 'stats') MoneyStatsUI.render(root);
    else if (sub === 'debts') MoneyDebtsUI.render(root);
    else if (sub === 'life') LifeStatsUI.render(root);
    else if (sub === 'wallet') MoneyWalletUI.render(root);
    else renderMain(root);
  }

  return { render };
})();