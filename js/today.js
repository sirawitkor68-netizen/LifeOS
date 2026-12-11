/* LifeOS today.js: simple Today screen (replaced in Phase 1 Part B). */
window.TodayUI = (() => {
  'use strict';
  const { h } = UI;

  function render(root) {
    const date = new Intl.DateTimeFormat('en-GB', {
      timeZone: Store.TIMEZONE, weekday: 'long', day: 'numeric', month: 'long'
    }).format(new Date());

    root.append(UI.pageHeader('Today', date));

    const rows = Quests.byStatus('active').map((q) =>
      h('a', { class: 'quest-row', href: '#/quests/' + q.id },
        h('div', { class: 'quest-main' },
          h('div', { class: 'quest-title', text: q.title }),
          h('div', { class: 'muted quest-next', text: 'Next: ' + (q.nextAction || 'none set') })),
        h('span', { class: 'chev', text: '›' })));

    root.append(
      UI.card({ title: 'Active quests' },
        rows.length ? rows : h('p', { class: 'muted', text: 'No active quests. Create one in the Quests tab.' })),
      h('div', { style: 'height:12px' }),
      UI.card({}, UI.emptyState({
        title: 'One Thing and Evening check-in',
        message: 'These arrive in Phase 1 Part B.'
      })));
  }

  return { render };
})();