/* LifeOS focus-ui.js: Focus screen (pick what and how long, countdown, log it). */
window.FocusUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const short = (s, n) => (s.length > (n || 34) ? s.slice(0, (n || 34) - 1) + '…' : s);
  const clockText = (sec) => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  const saveError = () => UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger', ms: 5000 });

  let sel = null;          // what you picked on the start screen
  let after = null;        // shown after logging: { run, mins }
  let tick = null;
  let paintNow = null;
  let celebrated = 0;

  // Leaving the Focus screen forgets the unfinished choices (the timer itself is saved).
  window.addEventListener('hashchange', () => { if (location.hash !== '#/focus') { after = null; sel = null; } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && paintNow) paintNow(); });

  const goFocus = () => { if (location.hash === '#/focus') refresh(); else location.hash = '#/focus'; };

  // o: { kind, id, title, minutes }. With minutes the timer starts at once, without it you pick the length.
  function open(o) {
    const x = o || {};
    if (Focus.run()) { UI.toast('Finish or stop the current focus session first.'); goFocus(); return; }
    after = null;
    if (x.minutes) {
      if (!Focus.begin({ kind: x.kind, refId: x.id, title: x.title, minutes: x.minutes })) { saveError(); return; }
      sel = null;
    } else {
      sel = { kind: x.kind || '', refId: x.id || '', title: x.title || '', minutes: Focus.preset(Store.settings().lastFocus).min };
    }
    goFocus();
  }

  /* ---------- start screen ---------- */
  const same = (a, b) => a.kind === b.kind && a.refId === b.refId && (a.kind !== 'text' || a.title === b.title);

  function targets() {
    const out = [];
    const g = Tasks.groups();
    [...g.overdue, ...g.today, ...g.upcoming].slice(0, 5).forEach((t) => {
      out.push({ kind: 'task', refId: t.id, title: t.title, label: Tasks.typeOf(t).emoji + ' ' + t.title });
    });
    Quests.byStatus('active').forEach((q) => {
      const title = q.nextAction || q.title;
      out.push({ kind: 'quest', refId: q.id, title, label: '⚔️ ' + title });
    });
    return out;
  }

  function sessionsCard() {
    const list = Focus.sessionsOn(Store.todayKey());
    return UI.card({ title: 'Today', icon: '⏱️' },
      h('p', { class: 'next-text', text: 'Focused today: ' + Focus.todayMinutes() + ' min' }),
      list.length
        ? list.slice(-5).reverse().map((s) => h('div', { class: 'log-row' }, h('span', { class: 'muted', text: s.minutes + ' min  ' }), s.title || 'Focus time'))
        : h('p', { class: 'muted', text: 'No sessions yet. Even 2 minutes counts.' }));
  }

  function startSel() {
    const r = Focus.begin({ kind: sel.kind, refId: sel.refId, title: sel.title, minutes: sel.minutes }, true);
    if (!r) { saveError(); return; }
    sel = null;
    refresh();
  }

  function renderPick(root) {
    if (!sel) sel = { kind: '', refId: '', title: '', minutes: Focus.preset(Store.settings().lastFocus).min };
    const list = targets();
    if (sel.kind && !list.some((x) => same(x, sel))) list.unshift({ kind: sel.kind, refId: sel.refId, title: sel.title, label: '🎯 ' + sel.title });

    const startBtn = UI.button('▶️ Start ' + sel.minutes + ' min', { variant: 'primary', block: true, onClick: startSel });
    startBtn.classList.add('now-btn');

    root.append(
      UI.card({ title: 'What are you working on?', icon: '🎯' },
        h('div', { class: 'btn-group' },
          list.map((x) => UI.chip(short(x.label), {
            active: same(x, sel), onClick: () => { sel = { ...sel, kind: x.kind, refId: x.refId, title: x.title }; refresh(); }
          })),
          UI.chip('🚫 Nothing specific', { active: !sel.kind, onClick: () => { sel = { ...sel, kind: '', refId: '', title: '' }; refresh(); } }))),
      gap(),
      UI.card({ title: 'How long?', icon: '⏳' },
        h('div', { class: 'btn-group' },
          Focus.PRESETS.map((p) => UI.chip(p.label, { active: sel.minutes === p.min, onClick: () => { sel.minutes = p.min; refresh(); } })))),
      gap(), startBtn, gap(), sessionsCard());
  }

  /* ---------- running ---------- */
  function renderRun(root, r) {
    if (Focus.isDone(r)) { if (r.phase === 'break') renderBreakOver(root, r); else renderDone(root, r); return; }
    const brk = r.phase === 'break';
    const total = (r.endAt - r.startAt) / 1000;
    const clock = h('div', { class: 'focus-clock' + (brk ? ' brk' : ''), role: 'timer' });
    const bar = UI.progressBar(0);
    const fill = bar.firstChild;

    function paint() {
      if (!document.body.contains(clock)) { clearInterval(tick); document.title = 'LifeOS'; paintNow = null; return; }
      const left = Focus.secondsLeft(r);
      if (left <= 0) { clearInterval(tick); document.title = 'LifeOS'; paintNow = null; refresh(); return; }
      clock.textContent = clockText(left);
      document.title = (brk ? '☕ ' : '⏱️ ') + clockText(left);
      fill.style.setProperty('--p', Math.round((1 - left / total) * 100));
    }

    root.append(
      UI.card({ title: brk ? 'Break' : 'Focus', icon: brk ? '☕' : '🎯', class: 'main-card' },
        h('p', { class: 'main-title', text: r.title }),
        clock, bar, gap(10),
        h('p', { class: 'muted', text: brk ? 'Stretch and drink some water. Nothing to do.' : 'Just this one thing. You can lock the phone: the time keeps running.' })),
      gap(),
      UI.button(brk ? '⏭️ Skip break' : '⏹️ Stop', { onClick: brk ? () => { Focus.clear(); refresh(); } : () => stopEarly(r) }));

    paintNow = paint;
    paint();
    tick = setInterval(paint, 500);
  }

  function stopEarly(r) {
    const mins = Focus.elapsedMin(r);
    const m = UI.modal({
      title: 'Stop the timer?',
      content: h('p', { class: 'muted', text: mins >= 1 ? 'You focused for ' + mins + ' min so far. Log it?' : 'Less than a minute so far, so there is nothing to log.' }),
      actions: [
        UI.button('Keep going', { onClick: () => m.close() }),
        UI.button('Stop, no log', { onClick: () => { m.close(); Focus.clear(); refresh(); } }),
        mins >= 1 ? UI.button('📝 Log ' + mins + ' min', { variant: 'primary', onClick: () => { m.close(); doLog(r, mins); } }) : null
      ].filter(Boolean)
    });
  }

  function doLog(r, mins) {
    if (!Focus.log(r, mins)) { saveError(); return; }
    Focus.clear();
    UI.celebrate('Logged');
    after = { run: r, mins };
    refresh();
  }

  /* ---------- time is up ---------- */
  function renderDone(root, r) {
    if (celebrated !== r.startAt) { celebrated = r.startAt; UI.celebrate('Focus complete'); }
    root.append(UI.card({ title: 'Time is up', icon: '🎉', class: 'main-card' },
      h('p', { class: 'main-title', text: r.title }),
      h('p', { text: 'You focused for ' + r.minutes + ' minutes. Log it?' }),
      gap(10),
      h('div', { class: 'btn-group' },
        UI.button('📝 Log ' + r.minutes + ' min', { variant: 'primary', onClick: () => doLog(r, r.minutes) }),
        UI.button('Skip', { onClick: () => { Focus.clear(); refresh(); } }))));
  }

  function renderBreakOver(root, r) {
    root.append(UI.card({ title: 'Break is over', icon: '☕', class: 'main-card' },
      h('p', { class: 'main-title', text: r.title }),
      h('p', { text: 'Ready for another round, or done for now?' }),
      gap(10),
      h('div', { class: 'btn-group' },
        UI.button('🔁 Another ' + r.again + ' min', {
          variant: 'primary',
          onClick: () => { if (Focus.begin({ kind: r.kind, refId: r.refId, title: r.title, minutes: r.again })) refresh(); else saveError(); }
        }),
        UI.button('🏁 Finish', { onClick: () => { Focus.clear(); location.hash = '#/today'; } }))));
  }

  /* ---------- after logging ---------- */
  function finishButton(r) {
    if (r.kind === 'task') {
      const t = Tasks.get(r.refId);
      if (t && t.status !== 'done') {
        return UI.button('✅ Task done', { block: true, onClick: () => { Tasks.complete(t.id); UI.toast('🌸 Task done', { tone: 'success' }); refresh(); } });
      }
    } else if (r.kind === 'text') {
      const m = Days.mainItem();
      if (m && !m.done && m.kind === 'text' && m.title === r.title) {
        return UI.button('🎯 Main Quest done', { block: true, onClick: () => { Days.completeMain(); UI.celebrate('Main Quest done'); refresh(); } });
      }
    } else if (r.kind === 'quest' && Quests.get(r.refId)) {
      return UI.button('📖 Open quest', { block: true, onClick: () => { location.hash = '#/quests/' + r.refId; } });
    }
    return null;
  }

  function renderAfter(root) {
    const r = after.run;
    const more = r.minutes < 10 ? 10 : r.minutes;
    root.append(
      UI.card({ title: 'Saved', icon: '✅' },
        h('p', { class: 'next-text', text: after.mins + ' min logged' }),
        h('p', { class: 'muted', text: (r.kind === 'quest' ? 'Added to the quest log. ' : '') + 'Focused today: ' + Focus.todayMinutes() + ' min' })),
      gap(),
      h('div', { class: 'stack' },
        finishButton(r),
        r.breakMin > 0
          ? UI.button('☕ ' + r.breakMin + '-minute break', {
              variant: 'primary', block: true,
              onClick: () => { if (Focus.beginBreak(r)) { after = null; refresh(); } else saveError(); }
            })
          : null,
        UI.button('⏱️ Keep going: ' + more + ' min', {
          block: true,
          onClick: () => { if (Focus.begin({ kind: r.kind, refId: r.refId, title: r.title, minutes: more })) { after = null; refresh(); } else saveError(); }
        }),
        UI.button('🏁 Finish', { block: true, onClick: () => { after = null; location.hash = '#/today'; } })));
  }

  /* ---------- screen ---------- */
  function render(root) {
    clearInterval(tick);
    paintNow = null;
    document.title = 'LifeOS';
    const r = Focus.run();
    root.append(QX.backLink('#/today', '‹ Today'), UI.pageHeader('Focus', '⏱️ One thing at a time'));
    if (r) renderRun(root, r);
    else if (after) renderAfter(root);
    else renderPick(root);
  }

  return { render, open };
})();