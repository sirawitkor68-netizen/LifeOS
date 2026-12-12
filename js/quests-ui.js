/* LifeOS quests-ui.js: Quests list, wizard, Trophy Room and Archive. */
window.QuestsUI = (() => {
  'use strict';
  const { h } = UI;
  const { refresh, go, gap, plural, fmtDay, fmtStamp, backLink, typeIcon, coolingText } = QX;

  function questRow(q) {
    const prog = Quests.progress(q);
    return h('a', { class: 'quest-row', href: '#/quests/' + q.id },
      h('div', { class: 'quest-main' },
        h('div', { class: 'quest-title', text: typeIcon(q) + ' ' + q.title }),
        q.status === 'active' ? h('div', { class: 'muted quest-next', text: 'Next: ' + (q.nextAction || 'none set') }) : null,
        q.status === 'idea' ? h('div', { class: 'muted quest-next', text: coolingText(q) }) : null,
        prog !== null ? UI.progressBar(prog) : null),
      q.status === 'active' && Quests.isStale(q) ? h('span', { class: 'badge warn', text: '⚠️ Stale' }) : null,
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
    if (sub === 'archive' || sub === 'graveyard') return renderArchive(root);
    return QuestsDetail.render(root, sub);
  }

  /* ---------- list ---------- */
  function renderList(root) {
    const active = Quests.byStatus('active');
    const ideas = Quests.byStatus('idea');
    const stale = active.filter((q) => Quests.isStale(q));
    const st = Quests.stats();

    root.append(
      UI.pageHeader('Quests', 'Few at a time. Finish what you start.'),
      UI.button('➕ New quest', { variant: 'primary', block: true, onClick: () => go('#/quests/new') }),
      gap());

    if (stale.length) {
      root.append(
        UI.card({ title: 'Needs a decision', icon: '⚠️', class: 'warn-card' },
          h('p', { text: plural(stale.length, 'quest') + ' with no progress for ' + Quests.STALE_DAYS + '+ days. Open it and choose: continue, shrink, pause or end.' })),
        gap());
    }

    root.append(
      UI.card({ title: 'Active', icon: '⚔️' },
        h('p', { class: 'muted', text: 'Projects ' + Quests.activeProjects().length + '/' + Quests.MAX_ACTIVE + '  |  Books ' + Quests.activeBooks().length + '/' + Quests.MAX_BOOKS }),
        active.length
          ? h('div', {}, active.map(questRow))
          : h('p', { class: 'muted', text: 'Nothing active. Start an idea or create a new quest.' })),
      gap(),
      UI.card({ title: 'Ideas', icon: '💡' },
        ideas.length
          ? h('div', {}, ideas.map(questRow))
          : h('p', { class: 'muted', text: 'No ideas waiting. New quests rest here for ' + Quests.COOLING_DAYS + ' days first.' })),
      gap(),
      UI.card({},
        linkRow('🏆 Trophy Room', st.finished + ' finished', '#/quests/trophies'),
        linkRow('🗃️ Archive', (st.paused + st.ended) + ' paused or ended', '#/quests/archive')));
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
          UI.chip('🛠️ Project', { active: w.type === 'project', onClick: () => { w.type = 'project'; refresh(); } }),
          UI.chip('📚 Book', { active: w.type === 'book', onClick: () => { w.type = 'book'; refresh(); } })),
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
      bar.append(UI.button('Next ➡️', {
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
        UI.button('💡 Save as idea', { variant: 'primary', onClick: () => saveWizard(false) }),
        UI.button('▶️ Start now', { onClick: () => saveWizard(true) }));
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
      QuestsDetail.startFlow(rec.id, () => go('#/quests/' + rec.id));
    } else {
      UI.toast('Saved as an idea. It rests for ' + Quests.COOLING_DAYS + ' days.', { tone: 'success' });
      go('#/quests');
    }
  }

  /* ---------- Trophy Room and Archive ---------- */
  function renderTrophies(root) {
    const done = Quests.byStatus('finished').sort((a, b) => (b.finishedAt || '').localeCompare(a.finishedAt || ''));
    const st = Quests.stats();
    root.append(
      backLink(),
      UI.pageHeader('Trophy Room', 'Everything you finished'),
      UI.card({ title: 'Stats', icon: '📊' },
        h('div', { class: 'stat-row' },
          stat(st.finished, '🏆 finished'),
          stat(st.paused, '⏸️ paused'),
          stat(st.ended, '🍂 ended'),
          stat(st.rate === null ? '-' : Math.round(st.rate * 100) + '%', 'finish rate'))),
      gap());

    if (!done.length) {
      root.append(UI.card({}, UI.emptyState({ mark: '⭐', title: 'No trophies yet', message: 'Finish your first quest and it will live here.' })));
      return;
    }
    done.forEach((q) => {
      root.append(
        UI.card({},
          h('div', { class: 'quest-title', text: '🏆 ' + q.title }),
          h('div', { class: 'muted', text: 'Finished ' + fmtStamp(q.finishedAt) }),
          q.reflection ? h('p', { class: 'muted reflection', text: q.reflection }) : null),
        gap(10));
    });
  }

  function renderArchive(root) {
    const gone = [...Quests.byStatus('paused'), ...Quests.byStatus('ended')]
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    root.append(backLink(), UI.pageHeader('Archive', 'Paused and ended quests. No shame here.'));

    if (!gone.length) {
      root.append(UI.card({}, UI.emptyState({ mark: '🗃️', title: 'Nothing here', message: 'Paused and ended quests will rest here.' })));
      return;
    }
    const todayKey = Store.todayKey();
    gone.forEach((q) => {
      const due = q.status === 'paused' && q.revisitDate && q.revisitDate <= todayKey;
      root.append(
        UI.card({},
          h('a', { class: 'quest-title', href: '#/quests/' + q.id, text: typeIcon(q) + ' ' + q.title }),
          h('div', { class: 'badges' },
            h('span', { class: 'badge', text: q.status === 'paused' ? '⏸️ Paused' : '🍂 Ended' }),
            due ? h('span', { class: 'badge warn', text: '👀 Time to look again' }) : null),
          h('p', { class: 'muted', text: q.endReason || '' }),
          q.status === 'paused' && q.revisitDate ? h('p', { class: 'muted', text: 'Look again on ' + fmtDay(q.revisitDate) }) : null,
          gap(8),
          UI.button('💡 Move back to ideas', { onClick: () => QuestsDetail.onRevive(q.id) })),
        gap(10));
    });
  }

  return { render };
})();