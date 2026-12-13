/* LifeOS island.js: the island is CALCULATED from your data every time (no extra storage).
   Everything is placed in time order, so new things appear after the old ones and nothing moves. */
window.Island = (() => {
  'use strict';

  const COLS = IslandArt.COLS;
  const FLOWERS = ['#FF5C7A', '#FFD23F', '#FF8FB5', '#B28CFF', '#5BB8FF', '#FFFFFF'];
  const ART = {
    house: { emoji: '🏠', name: 'House' },
    library: { emoji: '🏛️', name: 'Library' },
    gym: { emoji: '🏋️', name: 'Gym' }
  };
  const artKey = (q) => (q.type === 'book' ? 'library' : (q.type === 'fitness' || q.type === 'gym') ? 'gym' : 'house');
  const artInfo = (q) => ART[artKey(q)];

  // Slot i -> tile. Each row of 6 is filled in a scattered column order.
  function slot(i) {
    const r = Math.floor(i / COLS);
    return { r, c: (5 * (i % COLS) + 2 * r) % COLS };
  }
  const cmp = (a, b) => String(a.at).localeCompare(String(b.at))
    || a.ord - b.ord
    || String(a.key).localeCompare(String(b.key));

  function collect() {
    const items = [];

    Quests.byStatus('finished').forEach((q) => {
      const art = artKey(q);
      items.push({ at: q.finishedAt || q.updatedAt || '', ord: 0, key: q.id, kind: 'building', art, quest: q, label: ART[art].emoji + ' ' + q.title });
    });

    // 3 focus sessions grow one plant: sprout, young plant, tree
    const ses = Store.list('focus').slice()
      .sort((a, b) => String(a.startedAt || a.createdAt).localeCompare(String(b.startedAt || b.createdAt)));
    for (let j = 0; j * 3 < ses.length; j++) {
      const stage = Math.min(3, ses.length - j * 3);
      const first = ses[j * 3];
      items.push({
        at: first.startedAt || first.createdAt || '', ord: 1, key: 'p' + j, kind: 'plant', stage,
        label: stage >= 3 ? '🌳 A tree, grown from 3 focus sessions'
          : stage === 2 ? '🌿 A young plant. 1 more focus session and it becomes a tree'
          : '🌱 A sprout. 2 more focus sessions and it becomes a tree'
      });
    }

    Tasks.all().filter((t) => t.status === 'done')
      .sort((a, b) => String(a.doneAt || a.updatedAt).localeCompare(String(b.doneAt || b.updatedAt)))
      .forEach((t, i) => items.push({
        at: t.doneAt || t.updatedAt || '', ord: 2, key: t.id, kind: 'flower',
        color: FLOWERS[i % FLOWERS.length], label: '🌸 A flower for: ' + t.title
      }));

    const ms = [];
    Quests.all().forEach((q) => (q.milestones || []).forEach((m) => {
      if (m.done) ms.push({ at: m.doneAt || q.lastProgressAt || q.createdAt || '', key: m.id, title: m.title });
    }));
    ms.sort(cmp).forEach((m, i) => items.push({
      at: m.at, ord: 3, key: m.key, kind: i % 2 ? 'fence' : 'path',
      label: (i % 2 ? '🪵 A fence piece for: ' : '🛤️ A path stone for: ') + m.title
    }));

    return items.sort(cmp);
  }

  // 2 weeds for each empty day (yesterday, the day before...), up to 6.
  // Doing any one thing today removes them. Brand-new islands never get weeds.
  function weedCount(hasItems) {
    if (!hasItems) return 0;
    const today = Store.todayKey();
    if (Buddy.activityOn(today) > 0) return 0;
    let empty = 0;
    for (let d = 1; d <= 3; d++) {
      if (Buddy.activityOn(Quests.addDays(today, -d)) === 0) empty += 1;
      else break;
    }
    return Math.min(6, empty * 2);
  }

  function build() {
    const items = collect();
    const w = weedCount(items.length > 0);
    const all = items.slice();
    for (let i = 0; i < w; i++) {
      all.push({ at: '', ord: 9, key: 'w' + i, kind: 'weed', label: '🌿 A weed. Do any one thing today and it disappears' });
    }
    const tiles = all.map((it, i) => ({ ...slot(i), ...it }));
    const count = (fn) => items.filter(fn).length;
    return {
      cols: COLS,
      rows: Math.max(4, Math.ceil(all.length / COLS)),
      tiles,
      weeds: w,
      itemCount: items.length,
      counts: {
        buildings: count((x) => x.kind === 'building'),
        trees: count((x) => x.kind === 'plant' && x.stage >= 3),
        young: count((x) => x.kind === 'plant' && x.stage < 3),
        flowers: count((x) => x.kind === 'flower'),
        paths: count((x) => x.kind === 'path' || x.kind === 'fence')
      }
    };
  }

  // The small island on Today shows the 2 newest rows.
  function viewRows(layout) {
    const end = Math.max(2, Math.ceil(layout.tiles.length / COLS));
    return { from: Math.max(0, end - 2), to: Math.min(layout.rows, end) };
  }

  return { ART, artInfo, build, viewRows };
})();