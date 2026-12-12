/* LifeOS tasks-ui.js: Tasks screen, task pop-up, 2-minute start. */
window.TasksUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const VIEWS = [['today', '📅 Today'], ['upcoming', '🗓️ Upcoming'], ['later', '📦 Later'], ['done', '✅ Done']];
  let view = 'today';

  const openAdd = (opts) => TaskForm.open({ ...(opts || {}), onDone: refresh });

  /* ---------- rows ---------- */
  function subText(t) {
    const q = t.questId ? Quests.get(t.questId) : null;
    return Tasks.dueText(t) + (q ? '  |  ⚔️ ' + q.title : '');
  }

  function toggle(t) {
    const wasDone = t.status === 'done';
    const res = wasDone ? Tasks.reopen(t.id) : Tasks.complete(t.id);
    if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
    if (!wasDone) UI.toast('🌸 Task done', { tone: 'success' });
    refresh();
  }

  function row(t) {
    const done = t.status === 'done';
    return h('div', { class: 'task-row' },
      h('button', {
        type: 'button', class: 'check' + (done ? ' on' : ''),
        'aria-label': (done ? 'Mark not done: ' : 'Mark done: ') + t.title,
        onClick: () => toggle(t)
      }, done ? '✓' : ''),
      h('button', { type: 'button', class: 'task-main', onClick: () => openDetail(t.id) },
        h('span', { class: 'task-title' + (done ? ' ms-done' : ''), text: Tasks.typeOf(t).emoji + ' ' + t.title }),
        h('span', { class: 'task-sub muted', text: subText(t) })),
      h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' }));
  }

  function listCard(title, icon, tasks, emptyText, cls) {
    return UI.card({ title, icon, class: cls },
      tasks.length ? h('div', {}, tasks.map(row)) : h('p', { class: 'muted', text: emptyText }));
  }

  /* ---------- screen ---------- */
  function render(root) {
    const g = Tasks.groups();
    const counts = { today: g.overdue.length + g.today.length, upcoming: g.upcoming.length, later: g.later.length, done: g.done.length };

    root.append(
      UI.pageHeader('Tasks', 'Small steps, one by one'),
      UI.button('➕ Add task', { variant: 'primary', block: true, onClick: () => openAdd() }),
      gap(),
      h('div', { class: 'btn-group' },
        VIEWS.map(([id, label]) => UI.chip(label + ' ' + counts[id], { active: view === id, onClick: () => { view = id; refresh(); } }))),
      gap());

    if (view === 'today') {
      if (g.overdue.length) {
        root.append(
          listCard('Still waiting', '⏰', g.overdue, '', 'warn-card'),
          h('p', { class: 'muted', style: 'margin-top:8px', text: 'These slipped by, and that is okay. Do one, move it to today, or delete it.' }),
          gap());
      }
      root.append(listCard('Today', '📅', g.today, 'Nothing planned for today. Add one with the ➕ button, or enjoy the space.'));
    } else if (view === 'upcoming') {
      root.append(listCard('Next 7 days', '🗓️', g.upcoming, 'Nothing coming up this week.'));
    } else if (view === 'later') {
      root.append(listCard('Later', '📦', g.later, 'No tasks waiting for later.'));
    } else {
      root.append(listCard('Done', '✅', g.done, 'Finished tasks show up here.'));
    }
  }

  /* ---------- task pop-up ---------- */
  function openDetail(id) {
    const t = Tasks.get(id);
    if (!t) return;
    const ty = Tasks.typeOf(t);
    const isOpen = t.status !== 'done';
    const overdue = Tasks.isOverdue(t);
    const q = t.questId ? Quests.get(t.questId) : null;

    const act = (label, variant, fn) => UI.button(label, {
      variant, block: true, onClick: () => { m.close(); fn(); }
    });

    const m = UI.modal({
      title: ty.emoji + ' ' + t.title,
      content: h('div', { class: 'stack' },
        h('div', { class: 'badges' },
          h('span', { class: 'badge', text: ty.label }),
          h('span', { class: 'badge' + (overdue ? ' warn' : ''), text: '📅 ' + Tasks.dueText(t) }),
          q ? h('span', { class: 'badge', text: '⚔️ ' + q.title }) : null),
        isOpen && t.type === 'admin' ? act('⏱️ 2-minute start', 'primary', () => startTimer(t.id, 2)) : null,
        isOpen ? act('✅ Mark done', isOpen && t.type === 'admin' ? '' : 'primary', () => toggle(t)) : act('↩️ Not done yet', '', () => toggle(t)),
        overdue ? act('📅 Move to today', '', () => {
          if (Tasks.update(t.id, { dueDate: Tasks.dueFor('today') }).ok) { UI.toast('Moved to today', { tone: 'success' }); refresh(); }
        }) : null,
        t.dueDate ? act('📆 Add to Google Calendar', '', () => window.open(Tasks.calendarUrl(t), '_blank', 'noopener')) : null,
        act('✏️ Edit', '', () => TaskForm.open({ task: t, onDone: refresh })),
        act('🗑️ Delete', 'danger', () => confirmDelete(t))),
      actions: [UI.button('Close', { onClick: () => m.close() })]
    });
  }

  async function confirmDelete(t) {
    const ok = await UI.confirm({ title: 'Delete this task?', message: t.title, confirmText: 'Delete', danger: true });
    if (!ok) return;
    if (Tasks.remove(t.id)) { UI.toast('Deleted'); refresh(); }
  }

  /* ---------- timer (keeps correct time when the phone sleeps: it uses the end time) ---------- */
  function startTimer(id, minutes) {
    const t = Tasks.get(id);
    if (!t) return;
    const endAt = Date.now() + minutes * 60000;
    const big = h('div', { class: 'big-time', role: 'timer', text: minutes + ':00' });
    let timer = null;

    const m = UI.modal({
      title: minutes === 2 ? '⏱️ 2-minute start' : '⏱️ ' + minutes + ' more minutes',
      content: h('div', { class: 'stack' },
        h('p', { class: 'muted', text: 'Just begin: ' + t.title + '. You can stop when the time is up.' }),
        big),
      onClose: () => clearInterval(timer),
      actions: [UI.button('Stop', { onClick: () => m.close() })]
    });

    function tick() {
      const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      big.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
      if (left <= 0) { m.close(); keepGoing(id); }
    }
    timer = setInterval(tick, 500);
  }

  function keepGoing(id) {
    const t = Tasks.get(id);
    if (!t) return;
    const m = UI.modal({
      title: '🎉 Time is up. Keep going?',
      content: h('p', { class: 'muted', text: 'You already started, which is the hardest part.' }),
      actions: [
        UI.button('Stop for now', { onClick: () => m.close() }),
        UI.button('✅ Done', { onClick: () => { m.close(); toggle(t); } }),
        UI.button('⏱️ 5 more minutes', { variant: 'primary', onClick: () => { m.close(); startTimer(id, 5); } })
      ]
    });
  }

  return { render, openAdd, openDetail };
})();