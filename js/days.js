/* LifeOS days.js: one record per day (Main Quest, Side Quests, Evening check-in). */
window.Days = (() => {
  'use strict';

  const COL = 'days';
  const todayKey = () => Store.todayKey();
  const forDate = (date) => Store.list(COL).find((d) => d.date === date) || null;
  const current = () => forDate(todayKey());

  function hour() {
    const hr = new Intl.DateTimeFormat('en-GB', { timeZone: Store.TIMEZONE, hour: '2-digit', hour12: false }).format(new Date());
    return Number(hr) % 24;
  }

  // Creates the day's record the first time, then updates it.
  function saveFor(date, patch) {
    const cur = forDate(date);
    if (cur) return Store.update(COL, cur.id, patch);
    return Store.add(COL, {
      date, mainKind: '', mainId: '', mainText: '', mainDone: false,
      sideIds: [], planned: false, skipped: false, plannedAt: null, checkin: null, ...patch
    });
  }
  const save = (patch) => saveFor(todayKey(), patch);

  /* ---------- Plan my day ---------- */
  function shouldOfferPlan() {
    const d = current();
    return hour() < 12 && !(d && (d.planned || d.skipped));
  }
  const skipPlan = () => save({ skipped: true });

  // p: { mainKind: 'quest' | 'task' | 'text' | '', mainId, mainText, sideIds }
  function setPlan(p) {
    return save({
      mainKind: p.mainKind || '', mainId: p.mainId || '', mainText: p.mainText || '',
      mainDone: false, sideIds: p.sideIds || [], planned: true, skipped: false, plannedAt: Store.now()
    });
  }

  /* ---------- Main Quest ---------- */
  function mainItem() {
    const d = current();
    if (!d || !d.mainKind) return null;
    if (d.mainKind === 'task') {
      const t = Tasks.get(d.mainId);
      if (t) {
        const ty = Tasks.typeOf(t);
        return { kind: 'task', id: t.id, title: t.title, sub: ty.emoji + ' ' + ty.label, done: t.status === 'done' };
      }
    } else if (d.mainKind === 'quest') {
      const q = Quests.get(d.mainId);
      if (q) {
        const since = d.plannedAt || d.createdAt;
        const done = q.status === 'finished'
          || (q.log || []).some((l) => l.text === 'Done: ' + d.mainText && l.at >= since);
        return { kind: 'quest', id: q.id, title: d.mainText, sub: '⚔️ ' + q.title, done };
      }
    }
    return { kind: 'text', id: '', title: d.mainText, sub: '✍️ My own', done: !!d.mainDone };
  }

  // Tasks and your own text can be finished here. A quest step is finished on the quest page.
  function completeMain() {
    const m = mainItem();
    if (!m || m.done) return false;
    if (m.kind === 'task') return Tasks.complete(m.id).ok;
    if (m.kind === 'text') return !!save({ mainDone: true });
    return false;
  }

  /* ---------- Side Quests ---------- */
  function sideTasks() {
    const d = current();
    const mainId = d && d.mainKind === 'task' ? d.mainId : '';
    if (d && d.planned && d.sideIds.length) {
      return d.sideIds.map((id) => Tasks.get(id)).filter((t) => t && t.id !== mainId);
    }
    const g = Tasks.groups();
    return [...g.overdue, ...g.today].filter((t) => t.id !== mainId).slice(0, 3);
  }

  /* ---------- suggestions for the plan ---------- */
  function mainSuggestions() {
    const out = [];
    Quests.byStatus('active').forEach((q) => {
      if (q.nextAction) out.push({ kind: 'quest', id: q.id, text: q.nextAction, label: '⚔️ ' + q.nextAction });
    });
    const g = Tasks.groups();
    [...g.overdue, ...g.today, ...g.upcoming].slice(0, 5).forEach((t) => {
      out.push({ kind: 'task', id: t.id, text: t.title, label: Tasks.typeOf(t).emoji + ' ' + t.title });
    });
    return out;
  }
  function sideCandidates(excludeId) {
    const g = Tasks.groups();
    return [...g.overdue, ...g.today, ...g.upcoming, ...g.later].filter((t) => t.id !== excludeId).slice(0, 12);
  }

  /* ---------- "What now?": overdue > due today > Main Quest > quickest ---------- */
  function whatNowList() {
    const g = Tasks.groups();
    const out = [];
    const seen = new Set();
    const push = (kind, id, title, why, emoji) => {
      const key = kind + ':' + id;
      if (seen.has(key) || !title) return;
      seen.add(key);
      out.push({ kind, id, title, why, emoji });
    };
    const task = (t, why) => push('task', t.id, t.title, why, Tasks.typeOf(t).emoji);

    g.overdue.forEach((t) => task(t, '⏰ Waiting for you'));
    g.today.forEach((t) => task(t, '📅 Due today'));
    const m = mainItem();
    if (m && !m.done) push(m.kind, m.id, m.title, '🎯 Your Main Quest', '🎯');
    g.upcoming.concat(g.later).filter((t) => t.type === 'admin').forEach((t) => task(t, '⚡ A quick one'));
    g.later.forEach((t) => task(t, '📦 Small and easy'));
    Quests.byStatus('active').forEach((q) => push('quest', q.id, q.nextAction, '⚔️ ' + q.title, '⚔️'));
    return out;
  }

  /* ---------- Evening check-in ---------- */
  function checkinHour() {
    const n = Store.settings().checkinHour;
    return Number.isInteger(n) && n >= 0 && n <= 23 ? n : 20;
  }
  const checkinDue = () => hour() >= checkinHour();
  const checkin = () => { const d = current(); return d && d.checkin ? d.checkin : null; };

  // c: the answers. tomorrow: { kind, id, text } or null.
  function saveCheckin(c, tomorrow) {
    const rec = save({ checkin: { ...c, at: Store.now() } });
    if (!rec) return { saved: false, tomorrowOk: false };
    if (!tomorrow) return { saved: true, tomorrowOk: true };
    const next = Quests.addDays(todayKey(), 1);
    const ok = saveFor(next, {
      mainKind: tomorrow.kind, mainId: tomorrow.id || '', mainText: tomorrow.text || '', mainDone: false,
      plannedAt: new Date(next + 'T00:00:00+07:00').toISOString()
    });
    return { saved: true, tomorrowOk: !!ok };
  }

  return {
    hour, current, forDate, save, saveFor, shouldOfferPlan, skipPlan, setPlan,
    mainItem, completeMain, sideTasks, mainSuggestions, sideCandidates, whatNowList,
    checkinHour, checkinDue, checkin, saveCheckin
  };
})();