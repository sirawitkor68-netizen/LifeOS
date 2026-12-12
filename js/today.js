/* LifeOS today.js: Today screen (the full version arrives in U2). */
window.TodayUI = (() => {
  'use strict';
  const { h } = UI;

  function bangkokHour() {
    const hr = new Intl.DateTimeFormat('en-GB', { timeZone: Store.TIMEZONE, hour: '2-digit', hour12: false }).format(new Date());
    return Number(hr) % 24;
  }

  function greeting() {
    const hr = bangkokHour();
    if (hr >= 5 && hr < 12) return '🌅 Good morning';
    if (hr >= 12 && hr < 17) return '☀️ Good afternoon';
    if (hr >= 17 && hr < 21) return '🌇 Good evening';
    return '🌙 Good night';
  }

  function questRow(q) {
    const prog = Quests.progress(q);
    return h('a', { class: 'quest-row', href: '#/quests/' + q.id },
      h('div', { class: 'quest-main' },
        h('div', { class: 'quest-title', text: q.title }),
        h('div', { class: 'muted quest-next', text: 'Next: ' + (q.nextAction || 'none set') }),
        prog !== null ? UI.progressBar(prog) : null),
      h('span', { class: 'chev', text: '›' }));
  }

  function render(root) {
    const date = new Intl.DateTimeFormat('en-GB', {
      timeZone: Store.TIMEZONE, weekday: 'long', day: 'numeric', month: 'long'
    }).format(new Date());

    root.append(UI.pageHeader('Today', greeting() + ' | ' + date));

    const active = Quests.byStatus('active');
    root.append(
      UI.card({ title: 'Active quests', icon: '⚔️' },
        active.length
          ? h('div', {}, active.map(questRow))
          : h('p', { class: 'muted', text: 'No active quests. Create one in the Quests tab.' })),
      h('div', { style: 'height:12px' }),
      UI.card({}, UI.emptyState({
        mark: '🎯',
        title: 'Main Quest and Evening check-in',
        message: 'These arrive in the next update.'
      })));
  }

  return { render };
})();