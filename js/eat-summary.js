/* LifeOS eat-summary.js: the "Today's Nutrition" card on the Eat screen.
   Layout only. All numbers come from Eat (eat.js). */
window.EatSummary = (() => {
  'use strict';
  const { h } = UI;
  const E = Eat;

  // flag: whether going over the target is shown in red (protein is never flagged).
  function column(label, v, goal, cls, flag) {
    const over = flag && goal > 0 && v > goal;
    return h('div', { class: 'eat-col' },
      h('p', { class: 'eat-col-num ' + cls + (over ? ' is-over' : ''), text: E.fmt(v) + ' g' }),
      h('p', { class: 'eat-col-label', text: label }),
      h('p', { class: 'muted eat-col-sub', text: goal > 0 ? E.fmt(v) + ' / ' + E.fmt(goal) + ' g' : 'no target' }),
      over ? h('p', { class: 'eat-col-over', role: 'status', text: 'OVER by ' + E.fmt(v - goal) + ' g' }) : null);
  }

  // t: totals, c: Eat.config(), s: Eat.status(...)
  function card(t, c, s) {
    const kids = [h('h2', { text: "Today's Nutrition" })];

    if (s.id === 'none') {
      kids.push(
        h('p', { class: 'eat-sum-kcal' }, E.fmt(t.kcal), h('span', { class: 'eat-unit', text: ' kcal' })),
        h('p', { class: 'muted eat-line', text: 'No target yet. You can still log what you eat.' }));
    } else {
      kids.push(h('p', { class: 'eat-sum-kcal ' + (s.id === 'over' ? 'over' : s.id === 'close' ? 'close' : 'good'),
        text: E.fmt(t.kcal) + ' / ' + E.fmt(c.target) + ' kcal' }));
      kids.push(h('div', { class: 'eat-bar' + (s.id === 'over' ? ' eat-over' : s.id === 'close' ? ' eat-close' : '') },
        UI.progressBar(t.kcal / c.target)));
      if (s.id === 'over') kids.push(h('div', { class: 'eat-banner over', role: 'status', text: 'OVER by ' + E.fmt(s.over) + ' kcal' }));
      if (s.id === 'close') kids.push(h('div', { class: 'eat-banner close', role: 'status', text: 'Almost at target: ' + E.fmt(s.left) + ' kcal left' }));
    }

    kids.push(h('div', { class: 'eat-cols' },
      column('Protein', t.protein, c.protein, 'prot', false),
      column('Fat', t.fat, c.fat, 'fat', true),
      column('Carbs', t.carbs, c.carbs, 'carb', true)));

    const avg = E.recentAverage();
    if (avg) {
      kids.push(h('div', { class: 'eat-divider' }),
        h('p', { class: 'muted eat-small', text: 'Recent average: ' + E.fmt(avg.avg) + ' kcal a day over ' + avg.days + ' logged ' + (avg.days === 1 ? 'day' : 'days') + '. One big day does not undo a week.' }));
    }
    return UI.card({ class: 'eat-card' }, kids);
  }

  return { card };
})();
