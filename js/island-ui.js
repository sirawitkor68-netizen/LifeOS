/* LifeOS island-ui.js: the island screen and the small island on Today. */
window.IslandUI = (() => {
  'use strict';
  const { h } = UI;

  const go = (hash) => { location.hash = hash; };
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });

  function summaryText(l) {
    const c = l.counts;
    const parts = [];
    if (c.buildings) parts.push('🏠 ' + c.buildings);
    if (c.trees) parts.push('🌳 ' + c.trees);
    if (c.young) parts.push('🌱 ' + c.young);
    if (c.flowers) parts.push('🌸 ' + c.flowers);
    if (c.paths) parts.push('🛤️ ' + c.paths);
    return parts.length ? parts.join('  ') : 'Empty and ready to grow';
  }

  function paint(layout, view) {
    const c = document.createElement('canvas');
    c.className = 'pixel island-canvas';
    IslandArt.drawIsland(c, layout, { fromRow: view.from, toRow: view.to });
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', 'Your island: ' + summaryText(layout));
    return c;
  }

  /* ---------- a finished quest, shown when you tap its building ---------- */
  function openBuilding(q) {
    const art = Island.artInfo(q);
    const mins = Focus.minutesFor('quest', q.id);
    const doneMs = (q.milestones || []).filter((m) => m.done).length;
    const m = UI.modal({
      title: art.emoji + ' ' + q.title,
      content: h('div', { class: 'stack' },
        h('div', { class: 'badges' },
          h('span', { class: 'badge ok', text: '🏆 Finished' + (q.finishedAt ? ' ' + QX.fmtStamp(q.finishedAt) : '') }),
          h('span', { class: 'badge', text: art.name }),
          mins > 0 ? h('span', { class: 'badge', text: '⏱️ ' + mins + ' min focused' }) : null,
          doneMs > 0 ? h('span', { class: 'badge', text: '🏁 ' + doneMs + ' milestones' }) : null),
        q.why ? h('p', { class: 'muted', text: 'Why: ' + q.why }) : null,
        q.definitionOfDone ? h('p', { class: 'muted', text: 'Done looked like: ' + q.definitionOfDone }) : null,
        q.reflection
          ? h('p', { class: 'reflection', text: 'What I learned: ' + q.reflection })
          : h('p', { class: 'muted', text: 'No reflection written for this one.' })),
      actions: [
        UI.button('📖 Open quest', { onClick: () => { m.close(); go('#/quests/' + q.id); } }),
        UI.button('Close', { variant: 'primary', onClick: () => m.close() })
      ]
    });
  }

  /* ---------- tapping the canvas ---------- */
  function onTap(ev, c, layout, from) {
    const box = c.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const px = (ev.clientX - box.left) * (c.width / box.width);
    const py = (ev.clientY - box.top) * (c.height / box.height);
    const col = Math.floor((px - IslandArt.M) / IslandArt.T);
    const row = Math.floor((py - IslandArt.M) / IslandArt.T) + from;
    const t = layout.tiles.find((x) => x.c === col && x.r === row);
    if (!t) { UI.toast('🌿 Grass. Things grow here as you get things done.'); return; }
    if (t.kind === 'building') openBuilding(t.quest);
    else UI.toast(t.label, { ms: 3500 });
  }

  /* ---------- cards ---------- */
  function buildingsCard(layout) {
    const list = layout.tiles.filter((t) => t.kind === 'building').map((t) => t.quest)
      .sort((a, b) => String(b.finishedAt || '').localeCompare(String(a.finishedAt || '')));
    return UI.card({ title: 'Buildings', icon: '🏠' },
      list.length
        ? h('div', {}, list.map((q) => h('div', { class: 'task-row' },
            h('button', { type: 'button', class: 'task-main', onClick: () => openBuilding(q) },
              h('span', { class: 'task-title', text: Island.artInfo(q).emoji + ' ' + q.title }),
              h('span', { class: 'task-sub muted', text: q.finishedAt ? 'Finished ' + QX.fmtStamp(q.finishedAt) : 'Finished' })),
            h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' }))))
        : h('p', { class: 'muted', text: 'No buildings yet. Finish a quest and its building appears, with a little name sign.' }));
  }

  function stat(n, label) {
    return h('div', { class: 'stat' }, h('div', { class: 'stat-n', text: String(n) }), h('div', { class: 'muted', text: label }));
  }
  function statsCard() {
    const st = Quests.stats();
    return UI.card({ title: 'Quest stats', icon: '📊' },
      h('div', { class: 'stat-row' },
        stat(st.finished, '🏆 finished'), stat(st.paused, '⏸️ paused'), stat(st.ended, '🍂 ended'),
        stat(st.rate === null ? '-' : Math.round(st.rate * 100) + '%', 'finish rate')));
  }

  function howCard() {
    return UI.card({ title: 'How the island grows', icon: '🌱' },
      h('div', { class: 'stack' },
        h('p', { text: '🌱 Every focus session grows a plant. 3 sessions make a tree.' }),
        h('p', { text: '🌸 Every finished task grows a flower.' }),
        h('p', { text: '🛤️ Every finished milestone adds a path stone or a fence piece.' }),
        h('p', { text: '🏛️ Every finished quest builds a building: a library for books, a house for the rest.' }),
        h('p', { text: '🌿 After a day with nothing done, a few weeds appear. Do any one thing and they are gone.' }),
        h('p', { class: 'muted', text: 'Nothing here is ever taken away as a punishment. Weeds are just weeds.' })));
  }

  /* ---------- screens ---------- */
  function render(root) {
    const layout = Island.build();
    const c = paint(layout, { from: 0, to: layout.rows });
    c.addEventListener('click', (ev) => onTap(ev, c, layout, 0));

    const hint = layout.weeds
      ? '🌿 A few weeds popped up. Do any one thing today and they disappear.'
      : layout.itemCount === 0
        ? 'Your island is empty. Finish a task or a focus session and something starts to grow. 🌱'
        : 'Tap anything to see what it is. Tap a building to see the quest you finished.';

    root.append(
      QX.backLink('#/today', '‹ Today'),
      UI.pageHeader('My island', summaryText(layout)),
      UI.card({ title: 'Island', icon: '🏝️' },
        h('div', { class: 'island-frame' }, c),
        gap(10),
        h('p', { class: 'muted', text: hint })),
      gap(), buildingsCard(layout),
      gap(), statsCard(),
      gap(), howCard(),
      gap(), UI.card({}, h('a', { class: 'quest-row', href: '#/quests/archive' },
        h('div', { class: 'quest-main' },
          h('div', { class: 'quest-title', text: '🗃️ Archive' }),
          h('div', { class: 'muted quest-next', text: 'Paused and ended quests' })),
        h('span', { class: 'chev', text: '›' }))));
  }

  // The small island under the buddy on Today
  function mini() {
    const layout = Island.build();
    const c = paint(layout, Island.viewRows(layout));
    return h('button', { type: 'button', class: 'island-mini', 'aria-label': 'Open my island', onClick: () => go('#/island') },
      h('span', { class: 'island-frame' }, c),
      h('span', { class: 'island-cap', text: '🏝️ ' + summaryText(layout) + '  ›' }));
  }

  return { render, mini };
})();