/* LifeOS day-brief.js: the pop-up after your wake-up (today) and after the evening check-in (tomorrow). */
window.DayBrief = (() => {
  'use strict';
  const { h } = UI;

  const DUE_KEYS = ['due', 'dueDate', 'dueOn', 'date', 'deadline'];
  const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const dueOf = (t) => { for (const k of DUE_KEYS) if (isDay(t[k])) return t[k]; return ''; };
  const label = (text) => h('div', { class: 'form-label', text });
  const muted = (text) => h('p', { class: 'muted', text });
  const line = (left, right) => h('div', { class: 'cat-head' }, h('span', { text: left }), right ? h('span', { class: 'muted', text: right }) : null);
  const groups = () => {
    const g = Tasks.groups();
    return { overdue: g.overdue || [], today: g.today || [], upcoming: g.upcoming || [], later: g.later || [] };
  };
  const taskLine = (t, sub) => line(Tasks.typeOf(t).emoji + ' ' + t.title, sub);
  const medLine = (x) => {
    const slot = Meds.slotOf(x.slot);
    return line(slot.icon + ' ' + x.name + (x.dose ? '  |  ' + x.dose : ''), x.time || slot.label);
  };
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  function mainTextFor(d) {
    if (!d || !d.mainKind) return '';
    if (d.mainKind === 'task') {
      const t = Tasks.get(d.mainId);
      return t ? t.title : (d.mainText || '');
    }
    return d.mainText || '';
  }

  // Shows up to 6 lines, then "and N more".
  function limited(list, make) {
    const kids = list.slice(0, 6).map(make);
    if (list.length > 6) kids.push(muted('and ' + (list.length - 6) + ' more'));
    return kids;
  }

  /* ---------- after the wake-up: today ---------- */
  function openToday() {
    const m = Days.mainItem();
    const mainTaskId = m && m.kind === 'task' ? m.id : '';
    const g = groups();
    const seen = new Set();
    const tasks = [];
    [...Days.sideTasks(), ...g.overdue, ...g.today].forEach((t) => {
      if (!t || t.id === mainTaskId || seen.has(t.id)) return;
      seen.add(t.id);
      tasks.push(t);
    });

    const kids = [label('🎯 Main Quest')];
    if (m && !m.done) kids.push(h('p', { class: 'next-text', text: m.title }), muted(m.sub));
    else if (m) kids.push(h('p', { text: '🎉 Already done today. Great work!' }));
    else kids.push(muted('Not chosen yet. One important thing is enough.'),
      UI.button('🌅 Plan my day', { variant: 'primary', block: true, onClick: () => { mod.close(); PlanUI.open(); } }));

    kids.push(label('✅ Tasks' + (tasks.length ? ' (' + tasks.length + ')' : '')));
    if (tasks.length) kids.push(h('div', {}, limited(tasks, (t) => taskLine(t, Tasks.dueText(t)))));
    else kids.push(muted('Nothing due today. Space for whatever you like 🌿'));

    if (Meds.all().length) {
      kids.push(label('💊 Meds and vitamins'));
      const today = Meds.todayList();
      const left = today.filter((x) => !x.taken);
      if (!today.length) kids.push(muted('Nothing scheduled today.'));
      else if (!left.length) kids.push(muted('🌿 All taken today.'));
      else kids.push(muted(plural(left.length, 'item') + ' to take today. Tick them on Today.'), h('div', {}, left.map(medLine)));
    }

    const mod = UI.modal({
      title: '☀️ Your day',
      content: h('div', { class: 'stack' }, kids),
      actions: [UI.button('Got it', { variant: 'primary', onClick: () => mod.close() })]
    });
  }

  /* ---------- after the evening check-in: tomorrow ---------- */
  function openTomorrow() {
    const tomorrow = Quests.addDays(Store.todayKey(), 1);
    const d = Days.forDate(tomorrow);
    const mainText = mainTextFor(d);
    const mainTaskId = d && d.mainKind === 'task' ? d.mainId : '';
    const g = groups();
    const all = [...g.overdue, ...g.today, ...g.upcoming, ...g.later];
    const due = all.filter((t) => t && t.id !== mainTaskId && dueOf(t) === tomorrow);
    const waiting = g.overdue.length;
    const morning = Meds.listFor(tomorrow).filter((x) => x.slot === 'morning');
    const dateText = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
      .format(new Date(tomorrow + 'T12:00:00Z'));

    const kids = [muted(dateText), label('🎯 Main Quest')];
    kids.push(mainText ? h('p', { class: 'next-text', text: mainText }) : muted('Not chosen. You can pick one in the morning.'));

    kids.push(label('✅ Tasks due tomorrow' + (due.length ? ' (' + due.length + ')' : '')));
    if (due.length) kids.push(h('div', {}, limited(due, (t) => taskLine(t, ''))));
    else kids.push(muted('Nothing due tomorrow.'));
    if (waiting) kids.push(muted('⏰ ' + plural(waiting, 'task') + ' still waiting from before.'));

    if (morning.length) {
      kids.push(label('💊 First thing tomorrow'), h('div', {}, morning.map(medLine)));
    }
    kids.push(muted('Sleep well 🌙'));

    const mod = UI.modal({
      title: '🌙 Tomorrow',
      content: h('div', { class: 'stack' }, kids),
      actions: [UI.button('Good night', { variant: 'primary', onClick: () => mod.close() })]
    });
  }

  return { openToday, openTomorrow };
})();
