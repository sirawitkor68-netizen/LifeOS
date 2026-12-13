/* LifeOS quests.js: Finish System rules and data. No screens here.
   Statuses: idea, active, finished, paused, ended. */
const Quests = (() => {
  'use strict';

  const COL = 'quests';
  const MAX_ACTIVE = 3;     // active projects (books are counted separately)
  const MAX_BOOKS = 1;
  const COOLING_DAYS = 7;
  const STALE_DAYS = 7;

  /* ---------- dates (Bangkok day keys like "2025-01-31") ---------- */
  const today = () => Store.todayKey();
  const keyOf = (iso) => Store.todayKey(new Date(iso));
  function addDays(key, n) {
    const d = new Date(key + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function daysBetween(a, b) {
    return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000);
  }

  /* ---------- reading ---------- */
  const all = () => Store.list(COL);
  const get = (id) => Store.get(COL, id);
  const byStatus = (s) => all().filter((q) => q.status === s);
  const activeProjects = () => byStatus('active').filter((q) => q.type !== 'book');
  const activeBooks = () => byStatus('active').filter((q) => q.type === 'book');

  function coolingLeft(q) {
    if (q.status !== 'idea' || !q.coolingUntil) return 0;
    return Math.max(0, daysBetween(today(), q.coolingUntil));
  }
  function daysSinceProgress(q) {
    const from = q.lastProgressAt || q.activatedAt || q.createdAt;
    return Math.max(0, daysBetween(keyOf(from), today()));
  }
  const isStale = (q) => q.status === 'active' && daysSinceProgress(q) >= STALE_DAYS;

  // Returns 0..1, or null when there is nothing to measure.
  function progress(q) {
    if (q.type === 'book' && q.book && q.book.totalPages > 0) {
      return Math.min(1, q.book.currentPage / q.book.totalPages);
    }
    if (q.milestones && q.milestones.length) {
      return q.milestones.filter((m) => m.done).length / q.milestones.length;
    }
    return null;
  }

  function stats() {
    const finished = byStatus('finished').length;
    const paused = byStatus('paused').length;
    const ended = byStatus('ended').length;
    const total = finished + paused + ended;
    return { finished, paused, ended, rate: total ? finished / total : null };
  }

  /* ---------- writing ---------- */
  const entry = (text) => ({ at: Store.now(), text });
  const withLog = (q, text) => [...(q.log || []), entry(text)];
  const fail = (error) => ({ ok: false, error });
  function save(id, patch) {
    const rec = Store.update(COL, id, patch);
    return rec ? { ok: true, quest: rec } : fail('Could not save. Check Settings for storage problems.');
  }

  function create(d) {
    const type = d.type === 'book' ? 'book' : 'project';
    return Store.add(COL, {
      title: String(d.title || '').trim(),
      type,
      status: 'idea',
      why: String(d.why || '').trim(),
      definitionOfDone: String(d.definitionOfDone || '').trim() || (type === 'book' ? 'Read to the last page' : ''),
      deadline: d.deadline || '',
      milestones: [],
      nextAction: String(d.nextAction || '').trim(),
      whenWhere: String(d.whenWhere || '').trim(),
      premortem: String(d.premortem || '').trim(),
      coolingUntil: addDays(today(), COOLING_DAYS),
      overrideReason: '',
      book: type === 'book' ? { totalPages: Math.max(0, Math.floor(Number(d.totalPages) || 0)), currentPage: 0 } : null,
      log: [],
      lastProgressAt: null,
      activatedAt: null,
      finishedAt: null,
      endReason: '',
      endNote: '',
      reflection: '',
      revisitDate: ''
    });
  }

  function canActivate(q) {
    if (!q.nextAction || !q.nextAction.trim()) return fail('Add exactly one next action first.');
    if (!q.definitionOfDone || !q.definitionOfDone.trim()) return fail('Write what "done" looks like first.');
    if (q.type === 'book') {
      if (activeBooks().length >= MAX_BOOKS) return fail('You already have 1 active book. Finish or pause it first.');
    } else if (activeProjects().length >= MAX_ACTIVE) {
      return fail('You already have ' + MAX_ACTIVE + ' active projects. Finish or pause one first.');
    }
    return { ok: true };
  }

  // Starting before the cooling period ends needs a written reason.
  function activate(id, overrideReason) {
    const q = get(id);
    if (!q) return fail('Quest not found.');
    if (q.status !== 'idea') return fail('Only ideas can be started.');
    const c = canActivate(q);
    if (!c.ok) return c;
    const cooling = coolingLeft(q) > 0;
    const reason = String(overrideReason || '').trim();
    if (cooling && !reason) {
      return { ok: false, needsOverride: true, error: 'This idea is still cooling. Give a reason to start early.' };
    }
    return save(id, {
      status: 'active',
      overrideReason: cooling ? reason : '',
      activatedAt: Store.now(),
      lastProgressAt: Store.now(),
      log: withLog(q, cooling ? 'Started early: ' + reason : 'Started')
    });
  }

  function edit(id, d) {
    const q = get(id);
    if (!q) return fail('Quest not found.');
    if (!String(d.title || '').trim()) return fail('The title cannot be empty.');
    if (!String(d.nextAction || '').trim()) return fail('Keep exactly one next action.');
    const patch = {
      title: d.title.trim(),
      why: String(d.why || '').trim(),
      definitionOfDone: String(d.definitionOfDone || '').trim(),
      nextAction: d.nextAction.trim(),
      deadline: d.deadline || ''
    };
    if (q.type === 'book' && q.book && d.totalPages !== undefined) {
      patch.book = { ...q.book, totalPages: Math.max(0, Math.floor(Number(d.totalPages) || 0)) };
    }
    return save(id, patch);
  }

  // The current next action is done; set the new one.
  function completeNextAction(id, newNext) {
    const q = get(id);
    if (!q) return fail('Quest not found.');
    const next = String(newNext || '').trim();
    if (!next) return fail('Write the next single step.');
    return save(id, {
      nextAction: next,
      lastProgressAt: Store.now(),
      log: withLog(q, 'Done: ' + (q.nextAction || 'a step'))
    });
  }

  function shrink(id, newNext) {
    const q = get(id);
    if (!q) return fail('Quest not found.');
    const next = String(newNext || '').trim();
    if (!next) return fail('Write a smaller step.');
    return save(id, { nextAction: next, lastProgressAt: Store.now(), log: withLog(q, 'Made smaller: ' + next) });
  }

  function continueQuest(id) {
    const q = get(id);
    if (!q) return fail('Quest not found.');
    return save(id, { lastProgressAt: Store.now(), log: withLog(q, 'Decided to continue') });
  }

  function note(id, text) {
    const q = get(id);
    if (!q) return fail('Quest not found.');
    return save(id, { log: withLog(q, text) });
  }

  function setPage(id, page) {
    const q = get(id);
    if (!q || q.type !== 'book' || !q.book) return fail('This is not a book quest.');
    let p = Math.floor(Number(page));
    if (!Number.isFinite(p) || p < 0) return fail('Enter a page number.');
    if (q.book.totalPages > 0) p = Math.min(p, q.book.totalPages);
    const moved = p > q.book.currentPage;
    return save(id, {
      book: { ...q.book, currentPage: p },
      lastProgressAt: moved ? Store.now() : q.lastProgressAt,
      log: moved ? withLog(q, 'Read to page ' + p) : q.log
    });
  }

  function addMilestone(id, title) {
    const q = get(id);
    if (!q) return fail('Quest not found.');
    const t = String(title || '').trim();
    if (!t) return fail('Write the milestone.');
    return save(id, { milestones: [...(q.milestones || []), { id: Store.uid(), title: t, done: false }] });
  }
  function toggleMilestone(id, mid) {
    const q = get(id);
    if (!q) return fail('Quest not found.');
    let turnedOn = false;
    const milestones = (q.milestones || []).map((m) => {
      if (m.id !== mid) return m;
      turnedOn = !m.done;
      return { ...m, done: !m.done, doneAt: !m.done ? Store.now() : null };
    });
    const patch = { milestones };
    if (turnedOn) patch.lastProgressAt = Store.now();
    return save(id, patch);
  }
  function removeMilestone(id, mid) {
    const q = get(id);
    if (!q) return fail('Quest not found.');
    return save(id, { milestones: (q.milestones || []).filter((m) => m.id !== mid) });
  }

  function finish(id, reflection) {
    const q = get(id);
    if (!q) return fail('Quest not found.');
    return save(id, {
      status: 'finished',
      finishedAt: Store.now(),
      lastProgressAt: Store.now(),
      reflection: String(reflection || '').trim(),
      log: withLog(q, 'Finished')
    });
  }
  function pause(id, reason, revisitDate) {
    const q = get(id);
    if (!q) return fail('Quest not found.');
    return save(id, {
      status: 'paused',
      endReason: String(reason || '').trim(),
      revisitDate: revisitDate || '',
      log: withLog(q, 'Paused: ' + (reason || ''))
    });
  }
  function end(id, reason, noteText) {
    const q = get(id);
    if (!q) return fail('Quest not found.');
    return save(id, {
      status: 'ended',
      endReason: String(reason || '').trim(),
      endNote: String(noteText || '').trim(),
      log: withLog(q, 'Ended: ' + (reason || ''))
    });
  }
  function revive(id) {
    const q = get(id);
    if (!q || (q.status !== 'paused' && q.status !== 'ended')) return fail('Nothing to move back.');
    const cool = q.status === 'ended' ? addDays(today(), COOLING_DAYS) : today();
    return save(id, { status: 'idea', coolingUntil: cool, log: withLog(q, 'Moved back to ideas') });
  }
  function remove(id) { return Store.remove(COL, id); }

  /* ---------- first run: one starter quest ---------- */
  function ensureSeed() {
    if (Store.isReadOnly()) return;
    if (Store.settings().questsSeeded) return;
    if (all().length === 0) {
      const rec = Store.add(COL, {
        title: 'Build LifeOS Phase 1',
        type: 'project',
        status: 'active',
        why: 'I want one calm place for my tasks, money and study.',
        definitionOfDone: 'Quests and Today both work on my iPhone.',
        deadline: '',
        milestones: [
          { id: Store.uid(), title: 'Quests tab working', done: false },
          { id: Store.uid(), title: 'Today screen and evening check-in working', done: false }
        ],
        nextAction: 'Test the Quests tab: create one idea and try the Stuck flow',
        whenWhere: '',
        premortem: '',
        coolingUntil: today(),
        overrideReason: 'Starter quest',
        book: null,
        log: [],
        lastProgressAt: Store.now(),
        activatedAt: Store.now(),
        finishedAt: null,
        endReason: '',
        endNote: '',
        reflection: '',
        revisitDate: ''
      });
      if (!rec) return;
    }
    Store.saveSettings({ questsSeeded: true });
  }

  return {
    MAX_ACTIVE, MAX_BOOKS, COOLING_DAYS, STALE_DAYS,
    addDays, daysBetween,
    all, get, byStatus, activeProjects, activeBooks,
    coolingLeft, daysSinceProgress, isStale, progress, stats,
    create, canActivate, activate, edit, completeNextAction, shrink, continueQuest, note,
    setPage, addMilestone, toggleMilestone, removeMilestone,
    finish, pause, end, revive, remove, ensureSeed
  };
})();