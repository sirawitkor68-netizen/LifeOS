/* LifeOS quests-detail.js: one quest's screen and its actions. */
window.QuestsDetail = (() => {
  'use strict';
  const { h } = UI;
  const { refresh, go, gap, plural, fmtDay, fmtStamp, backLink, typeIcon, statusBadge, coolingText, askFields, report } = QX;

  const PAUSE_REASONS = ['Too busy right now', 'Waiting on something', 'Lost energy for it', 'Other priorities'];
  const END_REASONS = ['No longer matters to me', 'Too big for now', 'Not my goal anymore', 'Replaced by something better', 'Other'];
  const STUCK = {
    'The step is too big': { tip: 'Cut it in half, then in half again, until it takes 5 minutes or less.', label: 'A much smaller step' },
    'I am not sure what to do': { tip: 'Write the very first physical action, like "open the file" or "message Khun A".', label: 'The very first action' },
    'Low energy or motivation': { tip: 'Pick a 5-minute version. Starting is the hard part, and you can stop after.', label: 'A 5-minute version' }
  };

  /* ---------- starting a quest ---------- */
  async function startFlow(id, after) {
    let res = Quests.activate(id, '');
    if (res.needsOverride) {
      const r = await askFields({
        title: 'Start before cooling ends?',
        message: 'Ideas rest for ' + Quests.COOLING_DAYS + ' days so you only start what you still want. Why start now?',
        fields: [{ key: 'reason', label: 'Why start now?', chips: ['I am excited and ready', 'It is urgent', 'It is already in progress'], multiline: true }],
        confirmText: 'Start now'
      });
      if (!r) { UI.toast('Kept as an idea'); after(); return; }
      res = Quests.activate(id, r.reason);
    }
    if (res.ok) UI.celebrate('Quest started');
    else UI.toast(res.error, { tone: 'danger', ms: 5000 });
    after();
  }

  /* ---------- screen ---------- */
  function render(root, id) {
    const q = Quests.get(id);
    root.append(backLink());
    if (!q) {
      root.append(UI.card({}, UI.emptyState({ mark: '🔍', title: 'Quest not found', message: 'It may have been deleted.', actionLabel: 'Back to Quests', onAction: () => go('#/quests') })));
      return;
    }

    root.append(h('div', { class: 'page-header' },
      h('h1', { text: q.title }),
      h('div', { class: 'badges' },
        statusBadge(q),
        h('span', { class: 'badge', text: typeIcon(q) + ' ' + QX.typeLabel(q) }),
        q.deadline ? h('span', { class: 'badge', text: '📅 Due ' + fmtDay(q.deadline) }) : null)));

    if (q.status === 'active') {
      if (Quests.isStale(q)) root.append(staleCard(q), gap());
      root.append(nextActionCard(q), gap());
      if (q.type === 'book' && q.book) root.append(bookCard(q), gap());
      root.append(milestoneCard(q), gap());
    }
    if (q.status === 'idea') {
      root.append(UI.card({ title: 'Idea', icon: '💡' },
        h('p', { text: coolingText(q) }),
        q.nextAction ? h('p', { class: 'muted', text: 'First step: ' + q.nextAction }) : null), gap());
    }

    if (q.status === 'active' || q.status === 'idea') { const more = QDetails.card(q); if (more) root.append(more, gap()); }
    root.append(whyCard(q), gap());

    if (q.status === 'finished') root.append(endCard('Finished ' + fmtStamp(q.finishedAt), q.reflection ? 'What I learned: ' + q.reflection : ''), gap());
    if (q.status === 'paused') root.append(endCard('Paused: ' + q.endReason, q.revisitDate ? 'Look again on ' + fmtDay(q.revisitDate) : ''), gap());
    if (q.status === 'ended') root.append(endCard('Ended: ' + q.endReason, q.endNote), gap());
    if (q.log && q.log.length && q.status === 'active') root.append(logCard(q), gap());

    root.append(actionsFor(q));
  }

  function nextActionCard(q) {
    return UI.card({ title: 'Next action (just one)', icon: '🎯' },
      h('p', { class: 'next-text', text: q.nextAction || 'No next action set' }),
      q.whenWhere ? h('p', { class: 'muted', text: 'When and where: ' + q.whenWhere }) : null,
      gap(8),
      h('div', { class: 'btn-group' },
        UI.button('✅ Mark done', { variant: 'primary', onClick: () => onNextDone(q.id) }),
        UI.button("🤔 I'm stuck", { onClick: () => onStuck(q.id) })));
  }

  function staleCard(q) {
    return UI.card({ title: 'Decision needed', icon: '⚠️', class: 'warn-card' },
      h('p', { text: 'No progress for ' + plural(Quests.daysSinceProgress(q), 'day') + '. Choose one:' }),
      gap(8),
      h('div', { class: 'btn-group' },
        UI.button('▶️ Continue', { onClick: () => onContinue(q.id) }),
        UI.button('✂️ Shrink', { onClick: () => onShrink(q.id) }),
        UI.button('⏸️ Pause', { onClick: () => onPause(q.id) }),
        UI.button('🍂 End', { onClick: () => onEnd(q.id) })));
  }

  function bookCard(q) {
    const total = q.book.totalPages;
    return UI.card({ title: 'Reading', icon: '📖' },
      h('p', { text: total > 0 ? 'Page ' + q.book.currentPage + ' of ' + total : 'Page ' + q.book.currentPage + ' (add total pages in Edit details)' }),
      total > 0 ? UI.progressBar(q.book.currentPage / total) : null,
      gap(10),
      UI.button('📄 Update page', { onClick: () => onPage(q.id) }));
  }

  function milestoneCard(q) {
    const rows = (q.milestones || []).map((m) => h('div', { class: 'milestone' },
      h('button', {
        type: 'button',
        class: 'check' + (m.done ? ' on' : ''),
        'aria-label': (m.done ? 'Mark not done: ' : 'Mark done: ') + m.title,
        onClick: () => { Quests.toggleMilestone(q.id, m.id); refresh(); }
      }, m.done ? '✓' : ''),
      h('span', { class: 'ms-text' + (m.done ? ' ms-done' : ''), text: m.title }),
      h('button', {
        type: 'button', class: 'x', 'aria-label': 'Remove ' + m.title,
        onClick: () => { Quests.removeMilestone(q.id, m.id); refresh(); }
      }, '×')));
    return UI.card({ title: 'Milestones', icon: '🏁' },
      rows.length ? h('div', {}, rows) : h('p', { class: 'muted', text: 'Optional. Add 2 to 5 checkpoints for a bigger quest.' }),
      gap(8),
      UI.button('+ Add milestone', { onClick: () => onAddMilestone(q.id) }));
  }

  function whyCard(q) {
    return UI.card({ title: 'Why and done', icon: '💭' },
      h('p', { class: 'muted', text: 'Why: ' + (q.why || 'not written') }),
      h('p', { class: 'muted', text: 'Done looks like: ' + (q.definitionOfDone || 'not written') }),
      q.premortem ? h('p', { class: 'muted', text: 'If I quit, it will probably be because: ' + q.premortem }) : null);
  }

  function endCard(title, text) {
    return UI.card({ title: 'Outcome', icon: '🏆' },
      h('p', { text: title }),
      text ? h('p', { class: 'muted reflection', text }) : null);
  }

  function logCard(q) {
    return UI.card({ title: 'Recent activity', icon: '📜' },
      q.log.slice(-6).reverse().map((l) => h('div', { class: 'log-row' }, h('span', { class: 'muted', text: fmtStamp(l.at) + '  ' }), l.text)));
  }

  function actionsFor(q) {
    if (q.status === 'active') {
      return h('div', { class: 'btn-group' },
        UI.button('🏆 Finish quest', { variant: 'primary', onClick: () => onFinish(q.id) }),
        UI.button('✏️ Edit details', { onClick: () => onEdit(q.id) }),
        UI.button('⏸️ Pause', { onClick: () => onPause(q.id) }),
        UI.button('🍂 End', { onClick: () => onEnd(q.id) }));
    }
    if (q.status === 'idea') {
      return h('div', { class: 'btn-group' },
        UI.button('▶️ Start quest', { variant: 'primary', onClick: () => startFlow(q.id, refresh) }),
        UI.button('✏️ Edit details', { onClick: () => onEdit(q.id) }),
        UI.button('🗑️ Delete idea', { variant: 'danger', onClick: () => onDelete(q.id) }));
    }
    if (q.status === 'paused' || q.status === 'ended') {
      return UI.button('💡 Move back to ideas', { variant: 'primary', onClick: () => onRevive(q.id) });
    }
    return null;
  }

  /* ---------- actions ---------- */
  async function onNextDone(id) {
    const q = Quests.get(id);
    if (!q) return;
    const r = await askFields({
      title: 'Nice. What is the next single step?',
      message: 'Done: ' + q.nextAction,
      fields: [{ key: 'next', label: 'Next action', chips: QPrompts.nextSteps(q), placeholder: 'One small, concrete step' }],
      confirmText: 'Save',
      altLabel: 'That was the last step'
    });
    if (!r) return;
    if (r.__alt) { onFinish(id); return; }
    if (report(Quests.completeNextAction(id, r.next), 'Step done')) refresh();
  }

  async function onStuck(id) {
    if (!Quests.get(id)) return;
    const r = await askFields({
      title: 'Stuck? That is normal.',
      message: 'Pick what fits best. Most of the time the fix is a smaller step.',
      fields: [{ key: 'why', label: 'What is in the way?', options: [...Object.keys(STUCK), 'I lost interest', 'Waiting on something'] }],
      confirmText: 'Next'
    });
    if (!r) return;
    Quests.note(id, 'Stuck: ' + r.why);

    if (STUCK[r.why]) {
      const s = STUCK[r.why];
      const r2 = await askFields({ title: 'Make it smaller', message: s.tip, fields: [{ key: 'next', label: s.label, chips: QPrompts.smallSteps(), placeholder: 'One small step' }], confirmText: 'Use this step' });
      if (!r2) { refresh(); return; }
      if (report(Quests.shrink(id, r2.next), 'Smaller step saved')) refresh();
      return;
    }
    if (r.why === 'Waiting on something') { await onPause(id, 'Waiting on something'); refresh(); return; }

    const r3 = await askFields({
      title: 'Lost interest?',
      message: 'Pause it to come back later, or end it for good. Both are fine.',
      fields: [{ key: 'choice', label: 'What do you want to do?', options: ['Pause it (come back later)', 'End it (let it go)'] }],
      confirmText: 'Continue'
    });
    if (!r3) { refresh(); return; }
    if (r3.choice.startsWith('Pause')) await onPause(id); else await onEnd(id);
  }

  function onContinue(id) {
    if (report(Quests.continueQuest(id), 'Okay. The 7-day clock is reset.')) refresh();
  }

  async function onShrink(id) {
    const r = await askFields({
      title: 'Shrink the next step',
      message: 'Make it small enough to start in 5 minutes.',
      fields: [{ key: 'next', label: 'New, smaller next action', chips: QPrompts.smallSteps(), placeholder: 'One small step' }],
      confirmText: 'Save'
    });
    if (!r) return;
    if (report(Quests.shrink(id, r.next), 'Smaller step saved')) refresh();
  }

  async function onPause(id, preset) {
    const r = await askFields({
      title: 'Pause this quest',
      message: 'Pausing frees a slot. It moves to the Archive, and you pick a date to look at it again.',
      fields: [
        { key: 'reason', label: 'Why pause it?', options: PAUSE_REASONS, value: preset || PAUSE_REASONS[0] },
        { key: 'date', label: 'Look at it again in', dates: [14, 30, 60, 90], value: Quests.addDays(Store.todayKey(), 30) }
      ],
      confirmText: 'Pause'
    });
    if (!r) return;
    if (report(Quests.pause(id, r.reason, r.date), 'Paused')) go('#/quests');
  }

  async function onEnd(id) {
    const r = await askFields({
      title: 'End this quest',
      message: 'Letting go is a valid choice. It moves to the Archive, and you can bring it back later.',
      fields: [
        { key: 'reason', label: 'Why end it?', options: END_REASONS },
        { key: 'note', label: 'Anything to remember? (optional)', chips: ['Might try again later', 'It was not the right time', 'I learned what I do not like', 'Something else needs me more'], multiline: true, optional: true }
      ],
      confirmText: 'End it'
    });
    if (!r) return;
    if (report(Quests.end(id, r.reason, r.note), 'Ended')) go('#/quests');
  }

  async function onFinish(id) {
    const q = Quests.get(id);
    if (!q) return;
    const r = await askFields({
      title: 'Finish "' + q.title + '"?',
      message: 'Take 30 seconds to look back.',
      fields: [{ key: 'reflection', label: 'What did you learn? What would you do differently?', chips: ['I can do more than I thought', 'Small steps work', 'Starting was the hardest part', 'I should ask for help sooner', 'I would plan more next time'], multiline: true, optional: true }],
      confirmText: 'Finish'
    });
    if (!r) return;
    if (report(Quests.finish(id, r.reflection))) {
      UI.celebrate('Quest finished');
      go('#/quests/trophies');
    }
  }

  async function onPage(id) {
    const q = Quests.get(id);
    if (!q || !q.book) return;
    const r = await askFields({
      title: 'Which page are you on?',
      fields: [{ key: 'page', label: 'Current page', stepper: { min: 0, max: q.book.totalPages > 0 ? q.book.totalPages : 5000, step: 5 }, value: q.book.currentPage }],
      confirmText: 'Save'
    });
    if (!r) return;
    if (!report(Quests.setPage(id, r.page))) return;
    const fresh = Quests.get(id);
    if (fresh.book.totalPages > 0 && fresh.book.currentPage >= fresh.book.totalPages) {
      const ok = await UI.confirm({ title: 'You reached the last page', message: 'Finish this book quest?', confirmText: 'Finish it' });
      if (ok) { onFinish(id); return; }
    }
    refresh();
  }

  async function onAddMilestone(id) {
    const r = await askFields({ title: 'New milestone', fields: [{ key: 'title', label: 'Milestone', chips: ['Plan it', 'First draft', 'Halfway done', 'Final check', 'Hand it in'], placeholder: 'e.g. Chapter 1 drafted' }], confirmText: 'Add' });
    if (!r) return;
    if (report(Quests.addMilestone(id, r.title))) refresh();
  }

  async function onEdit(id) {
    const q = Quests.get(id);
    if (!q) return;
    const fields = [
      { key: 'title', label: 'Title', value: q.title },
      { key: 'why', label: 'Why it matters', value: q.why, multiline: true, optional: true },
      { key: 'definitionOfDone', label: 'What does done look like?', value: q.definitionOfDone, optional: true },
      { key: 'nextAction', label: 'Next action (just one)', value: q.nextAction },
      { key: 'deadline', label: 'Deadline (optional)', type: 'date', value: q.deadline, optional: true }
    ];
    if (q.type === 'book') fields.push({ key: 'totalPages', label: 'Total pages', type: 'number', inputmode: 'numeric', value: q.book ? q.book.totalPages : '', optional: true });
    const r = await askFields({ title: 'Edit details', fields, confirmText: 'Save' });
    if (!r) return;
    if (report(Quests.edit(id, r), 'Saved')) refresh();
  }

  async function onDelete(id) {
    const ok = await UI.confirm({ title: 'Delete this idea?', message: 'This removes it for good.', confirmText: 'Delete', danger: true });
    if (!ok) return;
    if (Quests.remove(id)) { UI.toast('Deleted'); go('#/quests'); }
  }

  function onRevive(id) {
    if (report(Quests.revive(id), 'Moved back to Ideas')) go('#/quests');
  }

  return { render, startFlow, onRevive };
})();