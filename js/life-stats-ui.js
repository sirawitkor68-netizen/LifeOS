/* LifeOS life-stats-ui.js: whole-app Stats screen (tiles, bar charts and pie charts). */
window.LifeStatsUI = (() => {
  'use strict';
  const { h } = UI;
  const S = window.LifeStats;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const tip = (text) => UI.toast(text, { ms: 3500 });
  const num = (n) => String(n);
  const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  const note = (text) => h('p', { class: 'muted', style: 'margin-top:8px', text });
  const empty = (title, icon, text) => UI.card({ title, icon }, h('p', { class: 'muted', text }));
  const tile = (icon, value, label) => h('div', { class: 'tile' },
    h('div', { class: 'tile-v', text: value }), h('div', { class: 'tile-l muted', text: icon + ' ' + label }));

  let pid = 30;

  function fmtMin(m) {
    const x = Math.round(m);
    if (x < 60) return x + ' min';
    const hh = Math.floor(x / 60);
    const mm = x % 60;
    return mm ? hh + 'h ' + mm + 'm' : hh + 'h';
  }
  const dtf = (o, d) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(new Date(d + 'T00:00:00Z'));
  const DAY = { day: 'numeric', month: 'short' };
  const label = (b) => (pid === 7 ? dtf({ weekday: 'short' }, b.to) : pid === 30 ? String(Number(b.to.slice(8))) : dtf(DAY, b.from));
  const tipDay = (b) => (pid === 90
    ? dtf(DAY, b.from) + ' to ' + dtf(DAY, b.to)
    : dtf({ weekday: 'short', day: 'numeric', month: 'short' }, b.to));
  function changeText(cur, prev) {
    if (!(prev > 0)) return '';
    const pct = Math.round(((cur - prev) / prev) * 100);
    return (pct > 0 ? '↗ +' : pct < 0 ? '↘ −' : '→ ') + Math.abs(pct) + '%';
  }

  /* ---------- chart pieces ---------- */
  function axis(labels, all) {
    const l = all || labels.length < 4 ? labels : [labels[0], labels[Math.floor((labels.length - 1) / 2)], labels[labels.length - 1]];
    return h('div', { class: 'axis' + (all ? ' all' : '') }, l.map((x) => h('span', { text: x })));
  }

  // items: [{ label, value, hi, tip }]
  function bars(items, aria) {
    const all = pid === 7;
    const max = Math.max(1, ...items.map((i) => i.value));
    const cols = items.map((i) => h('button', {
      type: 'button', class: 'bar-col', 'aria-label': i.tip, onClick: () => tip(i.tip)
    }, i.value > 0
      ? h('span', { class: 'bar-fill' + (i.hi ? ' hi' : ''), style: 'height:' + Math.max(4, Math.round((i.value / max) * 100)) + '%' })
      : null));
    return h('div', { class: 'chart', role: 'group', 'aria-label': aria },
      h('div', { class: 'bars' + (all ? ' wide' : '') }, cols), axis(items.map((i) => i.label), all));
  }

  // items: [{ label, a, b, tip }], values 1 to 5.
  function pairBars(items, aria) {
    const all = pid === 7;
    const part = (v, cls) => (v > 0
      ? h('span', { class: 'bar-fill ' + cls, style: 'height:' + Math.max(4, Math.round((v / 5) * 100)) + '%' })
      : h('span', { class: 'bar-gap' }));
    const cols = items.map((i) => h('button', {
      type: 'button', class: 'bar-col grp', 'aria-label': i.tip, onClick: () => tip(i.tip)
    }, part(i.a, ''), part(i.b, 'inc')));
    return h('div', { class: 'chart', role: 'group', 'aria-label': aria },
      h('div', { class: 'bars' + (all ? ' wide' : '') }, cols), axis(items.map((i) => i.label), all));
  }

  function pieCard(title, icon, parts, center, sub, fmt, footer) {
    return UI.card({ title, icon },
      Pie.make(parts, { center, sub, fmt }),
      Pie.legend(parts, fmt),
      footer ? note(footer) : null);
  }

  /* ---------- cards ---------- */
  function summaryCard(s, act, st) {
    return UI.card({ title: 'Highlights', icon: '🌟' }, h('div', { class: 'tiles' },
      tile('🎯', fmtMin(s.minutes), 'focus time'),
      tile('🔁', num(s.sessions), s.sessions === 1 ? 'focus session' : 'focus sessions'),
      tile('✅', num(s.tasks), s.tasks === 1 ? 'task done' : 'tasks done'),
      tile('🏁', num(s.milestones), s.milestones === 1 ? 'milestone done' : 'milestones done'),
      tile('🏆', num(s.finished), s.finished === 1 ? 'quest finished' : 'quests finished'),
      tile('📆', act.count + ' / ' + act.days, 'active days'),
      tile('🔥', st.current + (st.current === 1 ? ' day' : ' days'), 'streak, best ' + st.best),
      tile('📝', num(s.checkins), s.checkins === 1 ? 'check-in' : 'check-ins')));
  }

  function focusCard(bs, s, prev) {
    if (!s.minutes) return empty('Focus time', '🎯', 'No focus sessions in this time yet. Start one from Today.');
    const vals = S.focusSeries(bs);
    const items = bs.map((b, i) => ({ label: label(b), value: vals[i], hi: b.cur && vals[i] > 0, tip: tipDay(b) + ': ' + fmtMin(vals[i]) }));
    const c = changeText(s.minutes, prev.minutes);
    return UI.card({ title: 'Focus time', icon: '🎯' }, bars(items, 'Focus minutes'),
      note('Tap a bar to see it.' + (c ? '  ' + c + ' compared with the period before.' : '')));
  }

  function tasksCard(bs, s, r) {
    if (!s.tasks) return empty('Tasks done', '✅', 'No finished tasks in this time yet.');
    const vals = S.taskSeries(bs);
    const items = bs.map((b, i) => ({ label: label(b), value: vals[i], hi: b.cur && vals[i] > 0, tip: tipDay(b) + ': ' + vals[i] + (vals[i] === 1 ? ' task' : ' tasks') }));
    const parts = S.tasksByType(r);
    return UI.card({ title: 'Tasks done', icon: '✅' }, bars(items, 'Tasks done'), gap(14),
      Pie.make(parts, { center: num(s.tasks), sub: s.tasks === 1 ? 'task' : 'tasks', fmt: num }),
      Pie.legend(parts, num));
  }

  function moodCard(bs, s) {
    if (!s.checkins) return empty('Mood and energy', '😊', 'Do an evening check-in and your mood and energy show up here.');
    const m = S.moodSeries(bs);
    const items = bs.map((b, i) => ({
      label: label(b), a: m.mood[i], b: m.energy[i],
      tip: tipDay(b) + (m.mood[i] || m.energy[i] ? ': 😊 ' + (m.mood[i] || '–') + ', ⚡ ' + (m.energy[i] || '–') : ': no check-in')
    }));
    return UI.card({ title: 'Mood and energy', icon: '😊' }, pairBars(items, 'Mood and energy'),
      h('div', { class: 'key' },
        h('span', {}, h('span', { class: 'swatch', style: 'background:var(--accent)' }), '😊 Mood'),
        h('span', {}, h('span', { class: 'swatch', style: 'background:var(--ok)' }), '⚡ Energy')),
      note('Averages from your evening check-ins, 1 to 5. Average energy: ' + (s.energy ? s.energy + ' / 5' : '–') + '.'));
  }

  function questsCard() {
    const parts = S.questsByStatus();
    const prog = S.activeProgress();
    const total = parts.reduce((n, p) => n + p.total, 0);
    return UI.card({ title: 'Quests', icon: '⚔️' },
      parts.length ? Pie.make(parts, { center: num(total), sub: total === 1 ? 'quest' : 'quests', fmt: num }) : null,
      parts.length ? Pie.legend(parts, num) : h('p', { class: 'muted', text: 'No quests yet.' }),
      prog.length
        ? h('div', { style: 'margin-top:12px' },
          h('div', { class: 'form-label', text: 'Active quests' }),
          prog.map((q) => h('div', { class: 'cat-row' },
            h('div', { class: 'cat-head' }, h('span', { text: short(q.title, 28) }), h('span', { text: q.ratio === null ? '–' : Math.round(q.ratio * 100) + '%' })),
            q.ratio === null ? null : UI.progressBar(q.ratio),
            h('div', { class: 'task-sub muted', text: q.text }))))
        : null);
  }

  function moneyCard() {
    const spent = Money.sum(Money.inMonth(Money.thisMonth()));
    const c = MoneySafe.calc();
    const t = MoneyDebts.totals();
    return UI.card({ title: 'Money this month', icon: '💰' },
      h('div', { class: 'tiles' },
        tile('💸', Money.fmt(spent), 'spent'),
        tile('💵', Money.fmt(c.income), 'income'),
        tile('🛟', c.hasIncome ? (c.left > 0 ? Money.fmt(c.perDay) + ' a day' : '🌧️ none spare') : '–', 'safe to spend'),
        tile('🏦', Money.fmt(MoneyLedger.balance()), 'cash balance'),
        tile('🤝', Money.fmt(t.owed), 'owed to me'),
        tile('🙇', Money.fmt(t.owe), 'I owe')),
      gap(10),
      UI.button('📊 Open money charts', { block: true, onClick: () => { location.hash = '#/money/stats'; } }));
  }

  /* ---------- screen ---------- */
  function render(root) {
    const bs = S.buckets(pid);
    const r = S.range(pid);
    const s = S.summary(r);
    const prev = S.summary(S.prevRange(pid));

    root.append(
      UI.button('‹ Back', { onClick: () => { if (history.length > 1) history.back(); else location.hash = '#/more'; } }),
      UI.pageHeader('My stats', 'Your progress in pictures'),
      UI.button('📊 Progress Board: food, body, habits, wake-up, money', { block: true, onClick: () => { location.hash = '#/progress'; } }), gap(8),
      h('div', { class: 'btn-group' }, S.PERIODS.map((p) => UI.chip(p.label, {
        active: pid === p.id, onClick: () => { pid = p.id; refresh(); }
      }))),
      gap(),
      summaryCard(s, S.activeIn(r), S.streaks()), gap(),
      MoodsUI.calendarCard(), gap(),
      focusCard(bs, s, prev), gap());

    if (s.minutes) {
      root.append(
        pieCard('What I focused on', '🧠', S.focusByTitle(r), fmtMin(s.minutes), 'focused', fmtMin), gap(),
        pieCard('When I focus', '🕐', S.focusByTime(r), fmtMin(s.minutes), 'focused', fmtMin, 'Morning 5 to 12, afternoon 12 to 17, evening 17 to 22.'), gap());
    }

    root.append(tasksCard(bs, s, r), gap(), questsCard(), gap(), moneyCard());
  }

  return { render };
})();