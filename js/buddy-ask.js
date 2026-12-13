/* LifeOS buddy-ask.js: the buddy asks ONE missing quest detail per day. Answers are taps.
   State lives in settings: buddyAsk (today's question), buddyAskDone (date), buddySnooze. */
window.BuddyAsk = (() => {
  'use strict';
  const { h } = UI;

  const ORDER = ['why', 'done', 'pages', 'date'];
  const SNOOZE_DAYS = 7;
  const gap = (px) => h('div', { style: 'height:' + px + 'px' });
  const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  const QUESTION = {
    why: (t) => 'Quick question about "' + t + '": why does it matter to you?',
    done: (t) => 'What would "done" look like for "' + t + '"?',
    pages: (t) => 'How many pages is "' + t + '"?',
    date: (t) => 'When would you like to finish "' + t + '"?'
  };

  function snoozed(id, kind) {
    const at = (Store.settings().buddySnooze || {})[id + ':' + kind];
    return !!at && Quests.daysBetween(at, Store.todayKey()) < SNOOZE_DAYS;
  }

  // Active quests first, then ideas.
  function pickNext() {
    const list = [...Quests.byStatus('active'), ...Quests.byStatus('idea')];
    for (const q of list) {
      const miss = QDetails.missing(q);
      const kind = ORDER.find((k) => miss.includes(k) && !snoozed(q.id, k));
      if (kind) return { id: q.id, kind };
    }
    return null;
  }

  // Today's question. It is chosen once per day and kept until answered or skipped.
  function pending() {
    const s = Store.settings();
    const today = Store.todayKey();
    if (s.buddyAskDone === today) return null;
    let p = s.buddyAsk;
    if (!p || p.date !== today) {
      const n = pickNext();
      if (!n) return null;
      p = { date: today, id: n.id, kind: n.kind };
      Store.saveSettings({ buddyAsk: p });
    }
    const q = Quests.get(p.id);
    if (!q || (q.status !== 'active' && q.status !== 'idea') || !QDetails.missing(q).includes(p.kind)) return null;
    return { ...p, quest: q };
  }

  const doneToday = () => Store.saveSettings({ buddyAskDone: Store.todayKey() });

  function notNow(p) {
    const s = Store.settings();
    const snooze = { ...(s.buddySnooze || {}), [p.id + ':' + p.kind]: Store.todayKey() };
    Store.saveSettings({ buddySnooze: snooze, buddyAskDone: Store.todayKey() });
    UI.toast('No problem. I will ask something else another day. 💜');
    LifeOSApp.refresh();
  }

  function answered(p, value) {
    if (!QDetails.apply(p.id, p.kind, value)) {
      UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger', ms: 5000 });
      return;
    }
    doneToday();
    UI.toast('Thanks! That helps me cheer you on. 💜', { tone: 'success' });
    LifeOSApp.refresh();
  }

  async function more(p) {
    if (await QDetails.ask(p.id, p.kind, 'Only if you feel like it.')) {
      doneToday();
      LifeOSApp.refresh();
    }
  }

  // The card on Today, or null when there is nothing to ask.
  function card() {
    const b = Buddy.get();
    if (!b || Focus.run()) return null;
    const p = pending();
    if (!p) return null;

    let quick = null;
    if (p.kind === 'why') {
      quick = Pick.WHY.map((w) => UI.chip(w, { onClick: () => answered(p, w) }));
    } else if (p.kind === 'date') {
      quick = Pick.dateItems([7, 14, 30, 90], true).map((it) => UI.chip(it.label, { onClick: () => answered(p, it.value) }));
    }

    return UI.card({ title: b.name + ' is curious', icon: '🐾' },
      h('p', { class: 'next-text', text: QUESTION[p.kind](short(p.quest.title, 30)) }),
      h('p', { class: 'muted', text: 'One question a day, and you can skip it.' }),
      gap(10),
      quick ? h('div', { class: 'btn-group' }, quick) : null,
      quick ? gap(10) : null,
      h('div', { class: 'btn-group' },
        UI.button(quick ? '✍️ Other answer' : '💬 Answer', { variant: quick ? '' : 'primary', onClick: () => more(p) }),
        UI.button('🤷 Not now', { onClick: () => notNow(p) })));
  }

  return { card };
})();