/* LifeOS quests-ui.js: Quests screens (list, wizard, detail, Trophy Room, Graveyard). */
window.QuestsUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const go = (hash) => { location.hash = hash; };
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  function fmtDay(key) {
    if (!key) return '';
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', dateStyle: 'medium' })
      .format(new Date(key + 'T00:00:00Z'));
  }
  const fmtStamp = (iso) => fmtDay(Store.todayKey(new Date(iso)));
  const backLink = () => h('a', { class: 'back-link', href: '#/quests', text: '‹ Quests' });

  const PARK_REASONS = ['Too busy right now', 'Waiting on something', 'Lost energy for it', 'Other priorities'];
  const DROP_REASONS = ['No longer matters to me', 'Too big for now', 'Not my goal anymore', 'Replaced by something better', 'Other'];
  const STUCK = {
    'The step is too big': { tip: 'Cut it in half, then in half again, until it takes 5 minutes or less.', label: 'A much smaller step' },
    'I am not sure what to do': { tip: 'Write the very first physical action, like "open the file" or "message Khun A".', label: 'The very first action' },
    'Low energy or motivation': { tip: 'Pick a 5-minute version. Starting is the hard part, and you can stop after.', label: 'A 5-minute version' }
  };

  /* ---------- generic pop-up form ---------- */
  // fields: [{ key, label, type, multiline, options, value, placeholder, optional }]
  // Resolves to an object of values, { __alt: true }, or null if cancelled.
  function askFields(o) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; resolve(v); } };
      const inputs = {};
      const labels = o.fields.map((f) => {
        let el;
        if (f.options) {
          el = h('select', {}, f.options.map((opt) => h('option', { value: opt, text: opt })));
        } else if (f.multiline) {
          el = h('textarea', { rows: 3, placeholder: f.placeholder || '' });
        } else {
          el = h('input', { type: f.type || 'text', placeholder: f.placeholder || '', inputmode: f.inputmode || null });
        }
        if (f.value != null && f.value !== '') el.value = f.value;
        inputs[f.key] = el;
        return h('label', { class: 'field' }, f.label, el);
      });

      const m = UI.modal({
        title: o.title,
        content: h('div', { class: 'stack' }, o.message ? h('p', { class: 'muted', text: o.message }) : null, labels),
        onClose: () => finish(null),
        actions: [
          UI.button('Cancel', { onClick: () => m.close() }),
          o.altLabel ? UI.button(o.altLabel, { onClick: () => { finish({ __alt: true }); m.close(); } }) : null,
          UI.button(o.confirmText || 'Save', {
            variant: 'primary',
            onClick: () => {
              const values = {};
              for (const f of o.fields) {
                const v = inputs[f.key].value.trim();
                if (!v && !f.optional) { UI.toast('Please fill in: ' + f.label, { tone: 'danger' }); return; }
                values[f.key] = v;
              }
              finish(values);
              m.close();
            }
          })
        ].filter(Boolean)
      });
      const first = o.fields[0] && inputs[o.fields[0].key];
      if (first) setTimeout(() => first.focus(), 60);
    });
  }

  function report(res, okMessage) {
    if (res.ok) { if (okMessage) UI.toast(okMessage, { tone: 'success' }); return true; }
    UI.toast(res.error, { tone: 'danger', ms: 5000 });
    return false;
  }

  /* ---------- small pieces ---------- */
  function statusBadge(q) {
    if (q.status === 'active') return Quests.isStale(q) ? h('span', { class: 'badge warn', text: 'Stale' }) : h('span', { class: 'badge ok', text: 'Active' });
    const names = { idea: 'Idea', finished: 'Finished', parked: 'Parked', dropped: 'Dropped' };
    return h('span', { class: 'badge', text: names[q.status] || q.status });
  }

  function coolingText(q) {
    const left = Quests.coolingLeft(q);
    return left > 0 ? 'Cooling: ' + plural(left, 'day') + ' left' : 'Ready to start';
  }

  function questRow(q) {
    const prog = Quests.progress(q);
    return h('a', { class: 'quest-row', href: '#/quests/' + q.id },
      h('div', { class: 'quest-main' },
        h('div', { class: 'quest-title', text: q.title }),
        q.status === 'active' ? h('div', { class: 'muted quest-next', text: 'Next: ' + (q.nextAction || 'none set') }) : null,
        q.status === 'idea' ? h('div', { class: 'muted quest-next', text: coolingText(q) }) : null,
        prog !== null ? UI.progressBar(prog) : null),
      q.status === 'active' && Quests.isStale(q) ? h('span', { class: 'badge warn', text: 'Stale' }) : null,
      h('span', { class: 'chev', text: '›' }));
  }

  function linkRow(label, value, href) {
    return h('a', { class: 'quest-row', href },
      h('div', { class: 'quest-main' }, h('div', { class: 'quest-title', text: label }), h('div', { class: 'muted quest-next', text: value })),
      h('span', { class: 'chev', text: '›' }));
  }

  function stat(n, label) {
    return h('div', { class: 'stat' }, h('div', { class: 'stat-n', text: String(n) }), h('div', { class: 'muted', text: label }));
  }

  /* ---------- router entry ---------- */
  function render(root, params) {
    const sub = params[0];
    if (!sub) return renderList(root);
    if (sub === 'new') return renderWizard(root);
    if (sub === 'trophies') return renderTrophies(root);
    if (sub === 'graveyard') return renderGraveyard(root);
    return renderDetail(root, sub);
  }

  /* ---------- list ---------- */
  function renderList(root) {
    const active = Quests.byStatus('active');
    const ideas = Quests.byStatus('idea');
    const stale = active.filter((q) => Quests.isStale(q));
    const st = Quests.stats();
    const away = st.parked + st.dropped;

    root.append(
      UI.pageHeader('Quests', 'Few at a time. Finish what you start.'),
      UI.button('+ New quest', { variant: 'primary', block: true, onClick: () => go('#/quests/new') }),
      gap());

    if (stale.length) {
      root.append(
        UI.card({ title: 'Needs a decision', class: 'warn-card' },
          h('p', { text: plural(stale.length, 'quest') + ' with no progress for ' + Quests.STALE_DAYS + '+ days. Open it and choose: continue, shrink, park or drop.' })),
        gap());
    }

    root.append(
      UI.card({ title: 'Active' },
        h('p', { class: 'muted', text: 'Projects ' + Quests.activeProjects().length + '/' + Quests.MAX_ACTIVE + '  |  Books ' + Quests.activeBooks().length + '/' + Quests.MAX_BOOKS }),
        active.length
          ? h('div', {}, active.map(questRow))
          : h('p', { class: 'muted', text: 'Nothing active. Start an idea or create a new quest.' })),
      gap(),
      UI.card({ title: 'Ideas' },
        ideas.length
          ? h('div', {}, ideas.map(questRow))
          : h('p', { class: 'muted', text: 'No ideas waiting. New quests rest here for ' + Quests.COOLING_DAYS + ' days first.' })),
      gap(),
      UI.card({},
        linkRow('Trophy Room', st.finished + ' finished', '#/quests/trophies'),
        linkRow('Graveyard', away + ' parked or dropped', '#/quests/graveyard')));
  }

  /* ---------- launch wizard ---------- */
  let wiz = null;
  const newWiz = () => ({ step: 1, type: 'project', title: '', totalPages: '', why: '', definitionOfDone: '', deadline: '', nextAction: '', whenWhere: '', premortem: '' });

  function field(label, key, opts) {
    const o = opts || {};
    const el = o.multiline
      ? h('textarea', { rows: 3, placeholder: o.placeholder || '', onInput: (e) => { wiz[key] = e.target.value; } })
      : h('input', { type: o.type || 'text', inputmode: o.inputmode || null, placeholder: o.placeholder || '', onInput: (e) => { wiz[key] = e.target.value; } });
    el.value = wiz[key];
    return h('label', { class: 'field' }, label, el);
  }

  function validateStep(w, step) {
    if (step === 1 && !w.title.trim()) return 'Give it a title.';
    if (step === 2) {
      if (!w.why.trim()) return 'Write why it matters to you.';
      if (w.type !== 'book' && !w.definitionOfDone.trim()) return 'Write what "done" looks like.';
    }
    if (step === 3 && !w.nextAction.trim()) return 'Add the one next action.';
    return '';
  }

  function renderWizard(root) {
    if (!wiz) wiz = newWiz();
    const w = wiz;

    root.append(backLink(), UI.pageHeader('New quest', 'Step ' + w.step + ' of 3'), UI.progressBar(w.step / 3), gap(16));

    if (w.step === 1) {
      root.append(h('div', { class: 'stack' },
        h('div', { class: 'btn-group' },
          UI.chip('Project', { active: w.type === 'project', onClick: () => { w.type = 'project'; refresh(); } }),
          UI.chip('Book', { active: w.type === 'book', onClick: () => { w.type = 'book'; refresh(); } })),
        field('What is it called?', 'title', { placeholder: w.type === 'book' ? 'Book title' : 'e.g. Finish my study notes' }),
        w.type === 'book' ? field('Total pages', 'totalPages', { type: 'number', inputmode: 'numeric', placeholder: 'e.g. 320' }) : null));
    } else if (w.step === 2) {
      root.append(h('div', { class: 'stack' },
        field('Why does this matter to you?', 'why', { multiline: true, placeholder: 'The real reason, in a sentence or two' }),
        field(w.type === 'book' ? 'What counts as done? (optional)' : 'What does "done" look like?', 'definitionOfDone', { multiline: true, placeholder: w.type === 'book' ? 'Default: read to the last page' : 'Something you can check yes or no' }),
        field('Deadline (optional)', 'deadline', { type: 'date' })));
    } else {
      root.append(h('div', { class: 'stack' },
        field('The ONE next action', 'nextAction', { multiline: true, placeholder: 'One small, concrete step. Under 25 minutes is ideal.' }),
        field('When and where? (optional)', 'whenWhere', { placeholder: 'e.g. Tomorrow 9:00 at the library' }),
        field('Pre-mortem (optional)', 'premortem', { multiline: true, placeholder: 'Imagine you quit in 2 weeks. What is the most likely reason?' }),
        h('p', { class: 'muted', text: 'New quests rest as ideas for ' + Quests.COOLING_DAYS + ' days, so you only start what you still want. Starting early needs a reason.' })));
    }

    root.append(gap(16));
    const bar = h('div', { class: 'btn-group' });
    if (w.step > 1) bar.append(UI.button('Back', { onClick: () => { w.step -= 1; refresh(); } }));
    if (w.step < 3) {
      bar.append(UI.button('Next', {
        variant: 'primary',
        onClick: () => {
          const err = validateStep(w, w.step);
          if (err) { UI.toast(err, { tone: 'danger' }); return; }
          w.step += 1;
          refresh();
        }
      }));
    } else {
      bar.append(
        UI.button('Save as idea', { variant: 'primary', onClick: () => saveWizard(false) }),
        UI.button('Start now', { onClick: () => saveWizard(true) }));
    }
    root.append(bar, gap(),
      UI.button('Cancel', { variant: 'ghost', onClick: () => { wiz = null; go('#/quests'); } }));
  }

  function saveWizard(startNow) {
    const err = validateStep(wiz, 3);
    if (err) { UI.toast(err, { tone: 'danger' }); return; }
    const rec = Quests.create(wiz);
    if (!rec) { UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger', ms: 5000 }); return; }
    wiz = null;
    if (startNow) {
      startFlow(rec.id, () => go('#/quests/' + rec.id));
    } else {
      UI.toast('Saved as an idea. It rests for ' + Quests.COOLING_DAYS + ' days.', { tone: 'success' });
      go('#/quests');
    }
  }

  async function startFlow(id, after) {
    let res = Quests.activate(id, '');
    if (res.needsOverride) {
      const r = await askFields({
        title: 'Start before cooling ends?',
        message: 'Ideas rest for ' + Quests.COOLING_DAYS + ' days so you only start what you still want. Why start now?',
        fields: [{ key: 'reason', label: 'My reason', multiline: true }],
        confirmText: 'Start now'
      });
      if (!r) { UI.toast('Kept as an idea'); after(); return; }
      res = Quests.activate(id, r.reason);
    }
    if (res.ok) UI.celebrate('Quest started');
    else UI.toast(res.error, { tone: 'danger', ms: 5000 });
    after();
  }

  /* ---------- detail ---------- */
  function renderDetail(root, id) {
    const q = Quests.get(id);
    root.append(backLink());
    if (!q) {
      root.append(UI.card({}, UI.emptyState({ title: 'Quest not found', message: 'It may have been deleted.', actionLabel: 'Back to Quests', onAction: () => go('#/quests') })));
      return;
    }

    root.append(h('div', { class: 'page-header' },
      h('h1', { text: q.title }),
      h('div', { class: 'badges' },
        statusBadge(q),
        h('span', { class: 'badge', text: q.type === 'book' ? 'Book' : 'Project' }),
        q.deadline ? h('span', { class: 'badge', text: 'Due ' + fmtDay(q.deadline) }) : null)));

    if (q.status === 'active') {
      if (Quests.isStale(q)) root.append(staleCard(q), gap());
      root.append(nextActionCard(q), gap());
      if (q.type === 'book' && q.book) root.append(bookCard(q), gap());
      root.append(milestoneCard(q), gap());
    }
    if (q.status === 'idea') {
      root.append(UI.card({ title: 'Idea' },
        h('p', { text: coolingText(q) }),
        q.nextAction ? h('p', { class: 'muted', text: 'First step: ' + q.nextAction }) : null), gap());
    }

    root.append(whyCard(q), gap());

    if (q.status === 'finished') root.append(endCard('Finished ' + fmtStamp(q.finishedAt), q.reflection ? 'What I learned: ' + q.reflection : ''), gap());
    if (q.status === 'parked') root.append(endCard('Parked: ' + q.endReason, q.revisitDate ? 'Look again on ' + fmtDay(q.revisitDate) : ''), gap());
    if (q.status === 'dropped') root.append(endCard('Dropped: ' + q.endReason, q.endNote), gap());

    if (q.log && q.log.length && q.status === 'active') root.append(logCard(q), gap());

    root.append(actionsFor(q));
  }

  function nextActionCard(q) {
    return UI.card({ title: 'Next action (just one)' },
      h('p', { class: 'next-text', text: q.nextAction || 'No next action set' }),
      q.whenWhere ? h('p', { class: 'muted', text: 'When and where: ' + q.whenWhere }) : null,
      gap(8),
      h('div', { class: 'btn-group' },
        UI.button('Mark done', { variant: 'primary', onClick: () => onNextDone(q.id) }),
        UI.button("I'm stuck", { onClick: () => onStuck(q.id) })));
  }

  function staleCard(q) {
    const d = Quests.daysSinceProgress(q);
    return UI.card({ title: 'Decision needed', class: 'warn-card' },
      h('p', { text: 'No progress for ' + plural(d, 'day') + '. Choose one:' }),
      gap(8),
      h('div', { class: 'btn-group' },
        UI.button('Continue', { onClick: () => onContinue(q.id) }),
        UI.button('Shrink', { onClick: () => onShrink(q.id) }),
        UI.button('Park', { onClick: () => onPark(q.id) }),
        UI.button('Drop', { onClick: () => onDrop(q.id) })));
  }

  function bookCard(q) {
    const total = q.book.totalPages;
    return UI.card({ title: 'Reading' },
      h('p', { text: total > 0 ? 'Page ' + q.book.currentPage + ' of ' + total : 'Page ' + q.book.currentPage + ' (add total pages in Edit details)' }),
      total > 0 ? UI.progressBar(q.book.currentPage / total) : null,
      gap(10),
      UI.button('Update page', { onClick: () => onPage(q.id) }));
  }

  function milestoneCard(q) {
    const ms = q.milestones || [];
    const rows = ms.map((m) => h('div', { class: 'milestone' },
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
    return UI.card({ title: 'Milestones' },
      rows.length ? h('div', {}, rows) : h('p', { class: 'muted', text: 'Optional. Add 2 to 5 checkpoints for a bigger quest.' }),
      gap(8),
      UI.button('+ Add milestone', { onClick: () => onAddMilestone(q.id) }));
  }

  function whyCard(q) {
    return UI.card({ title: 'Why and done' },
      h('p', { class: 'muted', text: 'Why: ' + (q.why || 'not written') }),
      h('p', { class: 'muted', text: 'Done looks like: ' + (q.definitionOfDone || 'not written') }),
      q.premortem ? h('p', { class: 'muted', text: 'If I quit, it will probably be because: ' + q.premortem }) : null);
  }

  function endCard(title, text) {
    return UI.card({ title: 'Outcome' },
      h('p', { text: title }),
      text ? h('p', { class: 'muted reflection', text }) : null);
  }

  function logCard(q) {
    const recent = q.log.slice(-6).reverse();
    return UI.card({ title: 'Recent activity' },
      recent.map((l) => h('div', { class: 'log-row' }, h('span', { class: 'muted', text: fmtStamp(l.at) + '  ' }), l.text)));
  }

  function actionsFor(q) {
    if (q.status === 'active') {
      return h('div', { class: 'btn-group' },
        UI.button('Finish quest', { variant: 'primary', onClick: () => onFinish(q.id) }),
        UI.button('Edit details', { onClick: () => onEdit(q.id) }),
        UI.button('Park', { onClick: () => onPark(q.id) }),
        UI.button('Drop', { onClick: () => onDrop(q.id) }));
    }
    if (q.status === 'idea') {
      return h('div', { class: 'btn-group' },
        UI.button('Start quest', { variant: 'primary', onClick: () => startFlow(q.id, refresh) }),
        UI.button('Edit details', { onClick: () => onEdit(q.id) }),
        UI.button('Delete idea', { variant: 'danger', onClick: () => onDelete(q.id) }));
    }
    if (q.status === 'parked' || q.status === 'dropped') {
      return UI.button('Move back to ideas', { variant: 'primary', onClick: () => onRevive(q.id) });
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
      fields: [{ key: 'next', label: 'Next action', placeholder: 'One small, concrete step' }],
      confirmText: 'Save',
      altLabel: 'That was the last step'
    });
    if (!r) return;
    if (r.__alt) { onFinish(id); return; }
    if (report(Quests.completeNextAction(id, r.next), 'Step done')) refresh();
  }

  async function onStuck(id) {
    const q = Quests.get(id);
    if (!q) return;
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
      const r2 = await askFields({ title: 'Make it smaller', message: s.tip, fields: [{ key: 'next', label: s.label }], confirmText: 'Use this step' });
      if (!r2) { refresh(); return; }
      if (report(Quests.shrink(id, r2.next), 'Smaller step saved')) refresh();
      return;
    }
    if (r.why === 'Waiting on something') { await onPark(id, 'Waiting on something'); refresh(); return; }

    const r3 = await askFields({
      title: 'Lost interest?',
      message: 'Park it to come back later, or drop it for good. Both are fine.',
      fields: [{ key: 'choice', label: 'What do you want to do?', options: ['Park it (come back later)', 'Drop it (let it go)'] }],
      confirmText: 'Continue'
    });
    if (!r3) { refresh(); return; }
    if (r3.choice.startsWith('Park')) await onPark(id); else await onDrop(id);
  }

  function onContinue(id) {
    if (report(Quests.continueQuest(id), 'Okay. The 7-day clock is reset.')) refresh();
  }

  async function onShrink(id) {
    const r = await askFields({
      title: 'Shrink the next step',
      message: 'Make it small enough to start in 5 minutes.',
      fields: [{ key: 'next', label: 'New, smaller next action' }],
      confirmText: 'Save'
    });
    if (!r) return;
    if (report(Quests.shrink(id, r.next), 'Smaller step saved')) refresh();
  }

  async function onPark(id, preset) {
    const r = await askFields({
      title: 'Park this quest',
      message: 'Parking frees a slot. It moves to the Graveyard, and you pick a date to look at it again.',
      fields: [
        { key: 'reason', label: 'Why park it?', options: PARK_REASONS, value: preset || PARK_REASONS[0] },
        { key: 'date', label: 'Look at it again on', type: 'date', value: Quests.addDays(Store.todayKey(), 30) }
      ],
      confirmText: 'Park'
    });
    if (!r) return;
    if (report(Quests.park(id, r.reason, r.date), 'Parked')) go('#/quests');
  }

  async function onDrop(id) {
    const r = await askFields({
      title: 'Drop this quest',
      message: 'Letting go is a valid choice. It moves to the Graveyard, and you can bring it back later.',
      fields: [
        { key: 'reason', label: 'Why drop it?', options: DROP_REASONS },
        { key: 'note', label: 'Anything to remember? (optional)', multiline: true, optional: true }
      ],
      confirmText: 'Drop'
    });
    if (!r) return;
    if (report(Quests.drop(id, r.reason, r.note), 'Dropped')) go('#/quests');
  }

  async function onFinish(id) {
    const q = Quests.get(id);
    if (!q) return;
    const r = await askFields({
      title: 'Finish "' + q.title + '"?',
      message: 'Take 30 seconds to look back.',
      fields: [{ key: 'reflection', label: 'What did you learn? What would you do differently?', multiline: true, optional: true }],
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
      fields: [{ key: 'page', label: 'Current page', type: 'number', inputmode: 'numeric', value: q.book.currentPage }],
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
    const r = await askFields({ title: 'New milestone', fields: [{ key: 'title', label: 'Milestone', placeholder: 'e.g. Chapter 1 drafted' }], confirmText: 'Add' });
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

  /* ---------- Trophy Room and Graveyard ---------- */
  function renderTrophies(root) {
    const done = Quests.byStatus('finished').sort((a, b) => (b.finishedAt || '').localeCompare(a.finishedAt || ''));
    const st = Quests.stats();
    root.append(
      backLink(),
      UI.pageHeader('Trophy Room', 'Everything you finished'),
      UI.card({ title: 'Stats' },
        h('div', { class: 'stat-row' },
          stat(st.finished, 'finished'),
          stat(st.parked, 'parked'),
          stat(st.dropped, 'dropped'),
          stat(st.rate === null ? '-' : Math.round(st.rate * 100) + '%', 'finish rate'))),
      gap());

    if (!done.length) {
      root.append(UI.card({}, UI.emptyState({ mark: '★', title: 'No trophies yet', message: 'Finish your first quest and it will live here.' })));
      return;
    }
    done.forEach((q) => {
      root.append(
        UI.card({},
          h('div', { class: 'quest-title', text: q.title }),
          h('div', { class: 'muted', text: 'Finished ' + fmtStamp(q.finishedAt) }),
          q.reflection ? h('p', { class: 'muted reflection', text: q.reflection }) : null),
        gap(10));
    });
  }

  function renderGraveyard(root) {
    const gone = [...Quests.byStatus('parked'), ...Quests.byStatus('dropped')]
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    root.append(backLink(), UI.pageHeader('Graveyard', 'Parked and dropped quests. No shame here.'));

    if (!gone.length) {
      root.append(UI.card({}, UI.emptyState({ title: 'Nothing here', message: 'Parked and dropped quests will rest here.' })));
      return;
    }
    const todayKey = Store.todayKey();
    gone.forEach((q) => {
      const due = q.status === 'parked' && q.revisitDate && q.revisitDate <= todayKey;
      root.append(
        UI.card({},
          h('a', { class: 'quest-title', href: '#/quests/' + q.id, text: q.title }),
          h('div', { class: 'badges' },
            h('span', { class: 'badge', text: q.status === 'parked' ? 'Parked' : 'Dropped' }),
            due ? h('span', { class: 'badge warn', text: 'Time to look again' }) : null),
          h('p', { class: 'muted', text: q.endReason || '' }),
          q.status === 'parked' && q.revisitDate ? h('p', { class: 'muted', text: 'Look again on ' + fmtDay(q.revisitDate) }) : null,
          gap(8),
          UI.button('Move back to ideas', { onClick: () => onRevive(q.id) })),
        gap(10));
    });
  }

  return { render };
})();