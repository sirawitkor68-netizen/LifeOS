/* LifeOS money-stats-ui.js: Money > Stats (tiles, bar charts and pie charts). */
window.MoneyStatsUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const tip = (text) => UI.toast(text, { ms: 3500 });
  const shortMonth = (ym) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short' }).format(new Date(ym + '-01T00:00:00Z'));
  const tile = (icon, value, label) => h('div', { class: 'tile' },
    h('div', { class: 'tile-v', text: value }), h('div', { class: 'tile-l muted', text: icon + ' ' + label }));

  // labels: [{ text, cur }]. "all" shows every label, otherwise first, middle and last.
  function axis(labels, all) {
    const l = all || labels.length < 4 ? labels : [labels[0], labels[Math.floor((labels.length - 1) / 2)], labels[labels.length - 1]];
    return h('div', { class: 'axis' + (all ? ' all' : '') }, l.map((x) => h('span', { class: x.cur ? 'cur' : '', text: x.text })));
  }

  // items: [{ label, value, hi, tip }]. Zero values draw no bar.
  function bars(items, all, aria) {
    const max = Math.max(1, ...items.map((i) => i.value));
    const cols = items.map((i) => h('button', {
      type: 'button', class: 'bar-col', 'aria-label': i.tip, onClick: () => tip(i.tip)
    }, i.value > 0
      ? h('span', { class: 'bar-fill' + (i.hi ? ' hi' : ''), style: 'height:' + Math.max(4, Math.round((i.value / max) * 100)) + '%' })
      : null));
    return h('div', { class: 'chart', role: 'group', 'aria-label': aria },
      h('div', { class: 'bars' + (all ? ' wide' : '') }, cols), axis(items.map((i) => ({ text: i.label })), all));
  }

  /* ---------- cards ---------- */
  function summaryCard(ym, s) {
    const change = s.change === null ? '–' : (s.change > 0 ? '↗ +' : s.change < 0 ? '↘ −' : '→ ') + Math.abs(s.change) + '%';
    return UI.card({ title: Money.monthLabel(ym), icon: '📊' }, h('div', { class: 'tiles' },
      tile('💸', Money.fmt(s.total), 'spent'),
      tile('📆', Money.fmt(s.perDay), 'about a day'),
      tile('🔥', s.bestDay ? Money.fmt(s.bestDay.total) : '–', 'biggest day' + (s.bestDay ? ', ' + Money.dayLabel(s.bestDay.date) : '')),
      tile('🧾', s.biggest ? Money.fmt(s.biggest.amount) : '–', 'biggest: ' + (s.biggest ? (s.biggest.note || Money.catOf(s.biggest.cat).name) : 'none')),
      tile('🌿', String(s.noSpend), s.noSpend === 1 ? 'no-spend day' : 'no-spend days'),
      tile('📈', change, 'vs last month' + (ym === Money.thisMonth() ? ' so far' : ''))));
  }

  function dailyCard(ym, series) {
    const today = Store.todayKey();
    const items = series.map((d) => ({
      label: String(d.day), value: d.total, hi: d.date === today && d.total > 0, tip: Money.dayLabel(d.date) + ': ' + Money.fmt(d.total)
    }));
    return UI.card({ title: 'Day by day', icon: '📅' },
      bars(items, false, 'Spending per day'),
      h('p', { class: 'muted', style: 'margin-top:8px', text: 'Tap a bar to see the day.' + (ym === Money.thisMonth() ? ' The highlighted bar is today.' : '') }));
  }

  function shareCard(list) {
    const parts = MoneyStats.share(list);
    return UI.card({ title: 'Where it went', icon: '🥧' },
      Pie.make(parts, { center: Money.fmt(Money.sum(list)), sub: 'spent' }),
      Pie.legend(parts),
      h('p', { class: 'muted', style: 'margin-top:6px', text: 'Tap a slice to see it.' }));
  }

  function allocationCard(ym) {
    const a = MoneyStats.allocation(ym);
    if (!a) return null;
    return UI.card({ title: 'Where your income went', icon: '🧮' },
      Pie.make(a.parts, { center: Money.fmt(a.income), sub: 'income' }),
      Pie.legend(a.parts),
      h('p', { class: 'muted', style: 'margin-top:6px', text: a.over
        ? '🌦️ You spent a little more than you received this month. That happens.'
        : '🌿 "Left" is not spent and not planned yet.' }));
  }

  function incomeCard(ym) {
    const parts = MoneyStats.incomeShare(ym);
    if (!parts.length) return null;
    return UI.card({ title: 'Where income came from', icon: '💵' },
      Pie.make(parts, { center: Money.fmt(Money.sum(MoneyPlan.incomeIn(ym))), sub: 'received' }),
      Pie.legend(parts));
  }

  function weekCard(list) {
    const days = MoneyStats.weekdays(list);
    const top = days.reduce((a, d) => (d.total > a.total ? d : a), days[0]);
    const items = days.map((d) => ({ label: d.name, value: d.total, hi: false, tip: d.name + ': ' + Money.fmt(d.total) }));
    return UI.card({ title: 'Which days', icon: '🗓️' },
      bars(items, true, 'Spending by weekday'),
      h('p', { class: 'muted', style: 'margin-top:8px', text: top.total > 0 ? 'Most of your spending lands on ' + top.long + '.' : '' }));
  }

  function monthsCard(ms) {
    const max = Math.max(1, ...ms.map((m) => Math.max(m.spent, m.income)));
    const part = (v, cls) => (v > 0
      ? h('span', { class: 'bar-fill ' + cls, style: 'height:' + Math.max(4, Math.round((v / max) * 100)) + '%' })
      : h('span', { class: 'bar-gap' }));
    const cols = ms.map((m) => {
      const text = Money.monthLabel(m.ym) + ': 💵 in ' + Money.fmt(m.income) + ', 💸 out ' + Money.fmt(m.spent);
      return h('button', { type: 'button', class: 'bar-col grp', 'aria-label': text, onClick: () => tip(text) },
        part(m.income, 'inc'), part(m.spent, ''));
    });
    return UI.card({ title: 'Last 6 months', icon: '📈' },
      h('div', { class: 'chart', role: 'group', 'aria-label': 'Income and spending, last 6 months' },
        h('div', { class: 'bars wide' }, cols),
        axis(ms.map((m) => ({ text: shortMonth(m.ym), cur: m.cur })), true)),
      h('div', { class: 'key' },
        h('span', {}, h('span', { class: 'swatch', style: 'background:var(--ok)' }), '💵 In'),
        h('span', {}, h('span', { class: 'swatch', style: 'background:var(--accent)' }), '💸 Out')),
      h('div', { style: 'margin-top:10px' }, ms.slice().reverse().map((m) => h('div', { class: 'cat-head' },
        h('span', { text: Money.monthLabel(m.ym) }),
        h('span', { text: (m.income ? '💵 ' + Money.fmt(m.income) + '  ' : '') + '💸 ' + Money.fmt(m.spent) })))));
  }

  /* ---------- screen ---------- */
  function render(root) {
    const ym = MoneyPlan.view();
    const list = Money.inMonth(ym);
    const ms = MoneyStats.months(ym, 6);
    const any = ms.some((m) => m.spent > 0 || m.income > 0);

    root.append(UI.pageHeader('Stats', 'Your money in pictures'), MoneyPlanUI.nav('stats'), gap(), MoneyPlanUI.monthNav(), gap());

    if (!any) {
      root.append(UI.card({}, UI.emptyState({
        mark: '📊', title: 'No charts yet', message: 'Add an expense or some income and the charts appear here.',
        actionLabel: '➕ Add expense', onAction: () => MoneyForm.open({ onDone: refresh })
      })));
      return;
    }

    const incomeCards = [allocationCard(ym), incomeCard(ym)].filter(Boolean);

    if (list.length) {
      const series = MoneyStats.daily(ym);
      root.append(summaryCard(ym, MoneyStats.summary(ym, list, series)), gap(),
        dailyCard(ym, series), gap(), shareCard(list), gap());
      incomeCards.forEach((c) => root.append(c, gap()));
      root.append(weekCard(list), gap());
    } else {
      root.append(UI.card({}, h('p', { class: 'muted', text: 'Nothing spent in ' + Money.monthLabel(ym) + '. Use ‹ to look at another month.' })), gap());
      incomeCards.forEach((c) => root.append(c, gap()));
    }
    root.append(monthsCard(ms));
  }

  return { render };
})();