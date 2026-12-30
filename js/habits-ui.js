/* LifeOS habits-ui.js: the Habits card on Today. */
window.HabitsUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();

  function flip(habit, date) {
    const wasDone = Habits.isDone(habit.id, date);
    if (!Habits.toggle(habit.id, date)) {
      UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger' });
      return;
    }
    if (!wasDone && date === Habits.today() && Habits.allDoneToday()) {
      UI.toast('All habits done today 🌟', { tone: 'success' });
    }
    refresh();
  }

  function row(r) {
    const today = r.days[6];
    return h('div', { class: 'habit-row' },
      h('div', { class: 'habit-top' },
        h('button', {
          type: 'button',
          class: 'btn habit-btn' + (today.done ? ' on' : ''),
          'aria-pressed': today.done ? 'true' : 'false',
          onClick: () => flip(r.habit, today.date)
        }, (today.done ? '✓ ' : r.habit.emoji + ' ') + r.habit.label),
        h('span', { class: 'habit-count', text: r.count + ' of 7' })),
      h('div', { class: 'habit-grid' }, r.days.map((d, i) => h('button', {
        type: 'button',
        class: 'habit-dot' + (d.done ? ' on' : '') + (i === 6 ? ' today' : ''),
        'aria-pressed': d.done ? 'true' : 'false',
        'aria-label': r.habit.label + ', ' + Habits.dayLabel(d.date) + (d.done ? ', done' : ', not done'),
        onClick: () => flip(r.habit, d.date)
      }, h('span', { class: 'habit-box' })))));
  }

  function card() {
    const g = Habits.grid();
    const letters = h('div', { class: 'habit-grid habit-days', 'aria-hidden': 'true' },
      g.dates.map((d, i) => h('span', { class: 'habit-letter' + (i === 6 ? ' today' : ''), text: Habits.dayLetter(d) })));
    return UI.card({ title: 'Habits', icon: '✅', class: 'habit-card' },
      h('p', { class: 'muted habit-note', text: 'Last 7 days, today on the right. Tap a square to fix a day.' }),
      letters,
      g.rows.length ? g.rows.map(row) : h('p', { class: 'muted', text: 'No habits on the list. Add some with Edit habits.' }),
      UI.button('✏️ Edit habits', { variant: 'ghost', onClick: () => { location.hash = '#/habits'; } }));
  }

  return { card };
})();
