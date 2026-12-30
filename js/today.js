/* LifeOS today.js: Today screen. */
window.TodayUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const go = (hash) => { location.hash = hash; };
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });

  function greeting() {
    const hr = Days.hour();
    if (hr >= 5 && hr < 12) return '🌅 Good morning';
    if (hr >= 12 && hr < 17) return '☀️ Good afternoon';
    if (hr >= 17 && hr < 21) return '🌇 Good evening';
    return '🌙 Good night';
  }

  /* ---------- Plan my day offer ---------- */
  function planCard() {
    return UI.card({ title: 'Plan my day', icon: '🗓️' },
      h('p', { text: 'Pick today\'s Main Quest in under a minute. Just taps.' }),
      gap(10),
      h('div', { class: 'btn-group' },
        UI.button('🌅 Plan my day', { variant: 'primary', onClick: PlanUI.open }),
        UI.button('Skip today', { onClick: () => { Days.skipPlan(); refresh(); } })));
  }

  /* ---------- Focus ---------- */
  function focusCard(run) {
    if (run) {
      const left = Focus.secondsLeft(run);
      const brk = run.phase === 'break';
      const text = left > 0
        ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + ' left'
        : (brk ? 'Break is over.' : 'Finished! Log it?');
      return UI.card({ title: brk ? 'Break' : 'Focus running', icon: brk ? '☕' : '⏱️', class: 'main-card' },
        h('p', { class: 'next-text', text: run.title }),
        h('p', { text }),
        gap(8),
        UI.button('⏱️ Open timer', { variant: 'primary', onClick: () => go('#/focus') }));
    }
    return UI.card({ title: 'Focus', icon: '⏱️' },
      h('p', { class: 'next-text', text: 'Focused today: ' + Focus.todayMinutes() + ' min' }),
      gap(8),
      UI.button('▶️ Start focus', { onClick: () => FocusUI.open({}) }));
  }

  /* ---------- Main Quest ---------- */
  function doneMain() {
    if (Days.completeMain()) { UI.celebrate('Main Quest done'); refresh(); }
    else UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger' });
  }

  function mainCard() {
    const m = Days.mainItem();
    if (!m) {
      return UI.card({ title: 'Main Quest', icon: '🎯', class: 'main-card' },
        h('p', { class: 'muted', text: 'No Main Quest yet. Just one important thing is enough.' }),
        gap(10),
        UI.button('🎯 Choose my Main Quest', { variant: 'primary', onClick: PlanUI.open }));
    }
    const buttons = [];
    if (!m.done) {
      buttons.push(UI.button('▶️ Start', {
        variant: 'primary', onClick: () => FocusUI.open({ kind: m.kind, id: m.id, title: m.title })
      }));
      buttons.push(m.kind === 'quest'
        ? UI.button('📖 Open quest', { onClick: () => go('#/quests/' + m.id) })
        : UI.button('✅ Done', { onClick: doneMain }));
    }
    buttons.push(UI.button('🔄 Change', { onClick: PlanUI.open }));
    return UI.card({ title: 'Main Quest', icon: '🎯', class: 'main-card' + (m.done ? ' main-done' : '') },
      h('p', { class: 'main-title', text: m.title }),
      h('p', { class: 'muted', text: m.sub }),
      m.done ? h('p', { text: '🎉 Main Quest done. Great work!' }) : null,
      gap(10),
      h('div', { class: 'btn-group' }, buttons));
  }

  /* ---------- Side Quests ---------- */
  function sideRow(t) {
    const done = t.status === 'done';
    return h('div', { class: 'task-row' },
      h('button', {
        type: 'button', class: 'check' + (done ? ' on' : ''),
        'aria-label': (done ? 'Mark not done: ' : 'Mark done: ') + t.title,
        onClick: () => {
          if (done) Tasks.reopen(t.id); else { Tasks.complete(t.id); UI.toast('🌸 Task done', { tone: 'success' }); }
          refresh();
        }
      }, done ? '✓' : ''),
      h('button', { type: 'button', class: 'task-main', onClick: () => TasksUI.openDetail(t.id) },
        h('span', { class: 'task-title' + (done ? ' ms-done' : ''), text: Tasks.typeOf(t).emoji + ' ' + t.title }),
        h('span', { class: 'task-sub muted', text: Tasks.dueText(t) })),
      done ? null : h('button', {
        type: 'button', class: 'btn btn-sm', 'aria-label': 'Start ' + t.title,
        onClick: () => FocusUI.open({ kind: 'task', id: t.id, title: t.title })
      }, '▶️ Start'));
  }

  function sideCard() {
    const tasks = Days.sideTasks();
    return UI.card({ title: 'Side Quests', icon: '🗡️' },
      tasks.length
        ? h('div', {}, tasks.map(sideRow))
        : h('p', { class: 'muted', text: 'No side quests for today. Add a task with the ➕ button.' }));
  }

  /* ---------- What now? ---------- */
  function whatNow() {
    const list = Days.whatNowList();
    if (!list.length) { UI.toast('🌈 Nothing is waiting. Enjoy the space!'); return; }
    let i = 0;
    const body = h('div', { class: 'stack' });
    const m = UI.modal({ title: 'Do this for 10 minutes?', content: body, actions: [] });

    function draw() {
      const it = list[i];
      body.replaceChildren(
        h('div', { class: 'badges' }, h('span', { class: 'badge', text: it.why })),
        h('p', { class: 'next-text', text: it.emoji + ' ' + it.title }),
        h('p', { class: 'muted', text: 'Just 10 minutes. You can stop after.' }),
        h('div', { class: 'btn-group' },
          UI.button('▶️ Start', {
            variant: 'primary',
            onClick: () => { m.close(); FocusUI.open({ kind: it.kind, id: it.id, title: it.title, minutes: 10 }); }
          }),
          list.length > 1 ? UI.button('🔀 Another', { onClick: () => { i = (i + 1) % list.length; draw(); } }) : null,
          UI.button('Not now', { onClick: () => m.close() })));
    }
    draw();
  }

  /* ---------- Active quests ---------- */
  function questRow(q) {
    const prog = Quests.progress(q);
    return h('a', { class: 'quest-row', href: '#/quests/' + q.id },
      h('div', { class: 'quest-main' },
        h('div', { class: 'quest-title', text: QX.typeIcon(q) + ' ' + q.title }),
        h('div', { class: 'muted quest-next', text: 'Next: ' + (q.nextAction || 'none set') }),
        prog !== null ? UI.progressBar(prog) : null),
      h('span', { class: 'chev', text: '›' }));
  }

  function activeCard() {
    const active = Quests.byStatus('active');
    return UI.card({ title: 'Active quests', icon: '⚔️' },
      active.length
        ? h('div', {}, active.map(questRow))
        : h('p', { class: 'muted', text: 'No active quests. Create one in the Quests tab.' }));
  }

  /* ---------- screen ---------- */
  function toolsCard(running) {
    const n = Quests.byStatus('active').length;
    const kids = [UI.button('🤔 What now?', { variant: 'primary', block: true, onClick: whatNow })];
    if (!running) kids.push(UI.button('▶️ Start focus', { block: true, onClick: () => FocusUI.open({}) }));
    kids.push(UI.button('⚔️ Active quests (' + n + ')', { block: true, onClick: () => go('#/quests') }));
    kids.push(UI.button('📋 My day at a glance', { block: true, onClick: () => DayBrief.openToday() }));
    return UI.card({ title: 'Tools', icon: '🧰' }, h('div', { class: 'stack' }, kids));
  }

  function render(root) {
    const date = new Intl.DateTimeFormat('en-GB', {
      timeZone: Store.TIMEZONE, weekday: 'long', day: 'numeric', month: 'long'
    }).format(new Date());
    const run = Focus.run();
    // After check-in time the evening card goes to the top, until it is done.
    const eveningFirst = Days.checkinDue() && !Days.checkin();
    const add = (node) => { if (node) root.append(node, gap()); };

    root.append(UI.pageHeader('Today', greeting() + ' | ' + date));
    add(run ? focusCard(run) : null);
    add(eveningFirst ? CheckinUI.card() : null);
    add(WakeUI.card());
    add(MedsUI.todayCard());
    add(HabitsUI.card());
    add(EatUI.todayCard());
    add(BuddyAsk.card());
    add(Days.shouldOfferPlan() ? planCard() : null);
    add(mainCard());
    add(sideCard());
    add(MoneySafeUI.todayCard());
    if (!eveningFirst) add(CheckinUI.card());
    add(toolsCard(!!run));
    add(BuddyUI.strip());
  }

  return { render };
})();