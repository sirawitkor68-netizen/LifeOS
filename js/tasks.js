/* LifeOS tasks.js: task data and rules. No screens here. */
window.Tasks = (() => {
  'use strict';

  const COL = 'tasks';
  const TYPES = {
    study:    { emoji: '✏️', label: 'Study' },
    learn:    { emoji: '🧠', label: 'Learn' },
    admin:    { emoji: '📄', label: 'Admin / Docs' },
    personal: { emoji: '🌟', label: 'Personal' }
  };

  const today = () => Store.todayKey();
  const all = () => Store.list(COL);
  const get = (id) => Store.get(COL, id);
  const typeOf = (t) => TYPES[t.type] || TYPES.personal;
  const fail = (error) => ({ ok: false, error });
  const saved = (rec) => (rec ? { ok: true, task: rec } : fail('Could not save. Check Settings for storage problems.'));

  /* ---------- dates ---------- */
  // "This week" = the Sunday of this week (today, if today is Sunday)
  function weekEnd() {
    const dow = new Date(today() + 'T00:00:00Z').getUTCDay();
    return Quests.addDays(today(), (7 - dow) % 7);
  }
  function dueFor(choice) {
    if (choice === 'today') return today();
    if (choice === 'tomorrow') return Quests.addDays(today(), 1);
    if (choice === 'week') return weekEnd();
    return '';
  }
  const fmtDate = (key) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
    .format(new Date(key + 'T00:00:00Z'));

  function dueText(t) {
    if (!t.dueDate) return 'No date';
    const k = today();
    let d;
    if (t.dueDate === k) d = 'Today';
    else if (t.dueDate === Quests.addDays(k, 1)) d = 'Tomorrow';
    else if (t.dueDate < k) d = 'Was due ' + fmtDate(t.dueDate);
    else d = fmtDate(t.dueDate);
    return d + (t.dueTime ? ' ' + t.dueTime : '');
  }
  const isOverdue = (t) => t.status !== 'done' && !!t.dueDate && t.dueDate < today();

  /* ---------- writing ---------- */
  const cleanTime = (d) => (d.dueDate && /^\d{2}:\d{2}$/.test(d.dueTime || '') ? d.dueTime : '');

  function add(d) {
    const title = String(d.title || '').trim();
    if (!title) return fail('Give the task a name.');
    return saved(Store.add(COL, {
      title,
      type: TYPES[d.type] ? d.type : 'personal',
      dueDate: d.dueDate || '',
      dueTime: cleanTime(d),
      questId: d.questId || '',
      status: 'open',
      doneAt: null,
      plannedFor: ''     // used by "Plan my day" in the next step
    }));
  }

  function update(id, patch) {
    const t = get(id);
    if (!t) return fail('Task not found.');
    const n = { ...t, ...patch };
    n.title = String(n.title || '').trim();
    if (!n.title) return fail('Give the task a name.');
    return saved(Store.update(COL, id, {
      title: n.title,
      type: TYPES[n.type] ? n.type : 'personal',
      dueDate: n.dueDate || '',
      dueTime: cleanTime(n),
      questId: n.questId || '',
      plannedFor: n.plannedFor || ''
    }));
  }

  function complete(id) {
    if (!get(id)) return fail('Task not found.');
    return saved(Store.update(COL, id, { status: 'done', doneAt: Store.now() }));
  }
  function reopen(id) {
    if (!get(id)) return fail('Task not found.');
    return saved(Store.update(COL, id, { status: 'open', doneAt: null }));
  }
  const remove = (id) => Store.remove(COL, id);

  /* ---------- lists ---------- */
  function byDue(a, b) {
    return (a.dueDate || '9999').localeCompare(b.dueDate || '9999')
      || (a.dueTime || '').localeCompare(b.dueTime || '')
      || String(a.createdAt).localeCompare(String(b.createdAt));
  }
  function groups() {
    const t = today();
    const soon = Quests.addDays(t, 7);
    const open = all().filter((x) => x.status !== 'done').sort(byDue);
    return {
      overdue: open.filter((x) => x.dueDate && x.dueDate < t),
      today: open.filter((x) => x.dueDate === t),
      upcoming: open.filter((x) => x.dueDate > t && x.dueDate <= soon),
      later: open.filter((x) => !x.dueDate || x.dueDate > soon),
      done: all().filter((x) => x.status === 'done')
        .sort((a, b) => String(b.doneAt || '').localeCompare(String(a.doneAt || ''))).slice(0, 30)
    };
  }

  /* ---------- Google Calendar link ---------- */
  // Times are Bangkok time (ctz). 30 minutes by default, all-day when there is no time.
  function calendarUrl(t) {
    if (!t.dueDate) return '';
    const stamp = (d) => d.toISOString().slice(0, 19).replace(/[-:]/g, '');
    let dates;
    if (t.dueTime) {
      const s = new Date(t.dueDate + 'T' + t.dueTime + ':00Z');
      dates = stamp(s) + '/' + stamp(new Date(s.getTime() + 30 * 60000));
    } else {
      dates = t.dueDate.replace(/-/g, '') + '/' + Quests.addDays(t.dueDate, 1).replace(/-/g, '');
    }
    const q = t.questId ? Quests.get(t.questId) : null;
    const details = typeOf(t).label + ' task from LifeOS' + (q ? ' (quest: ' + q.title + ')' : '');
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE'
      + '&text=' + encodeURIComponent(t.title)
      + '&dates=' + dates
      + '&details=' + encodeURIComponent(details)
      + '&ctz=Asia%2FBangkok';
  }

  return {
    TYPES, typeOf, all, get, add, update, complete, reopen, remove,
    groups, dueFor, dueText, isOverdue, calendarUrl
  };
})();