/* LifeOS quests-new.js: Quick Start. Name, type, first step: three taps, then Start. */
window.QuestsNew = (() => {
  'use strict';
  const { h } = UI;
  const { refresh, go, gap, backLink } = QX;

  const TYPES = [['project', '🛠️ Project'], ['book', '📚 Book'], ['fitness', '💪 Fitness']];
  const NAMES = {
    project: ['Finish my school project', 'Fill in my documents', 'Tidy my room', 'Learn something new'],
    book: [],
    fitness: ['Get a bit fitter', 'Stretch every day', 'Walk more']
  };
  const STEPS = {
    project: ['Write down the 3 smallest steps', 'Open the file and look at it for 2 minutes', 'List everything I need', 'Find one good example', 'Ask someone for help'],
    book: ['Read the first 10 pages', 'Read for 10 minutes', 'Put the book where I can see it', 'Read the first chapter'],
    fitness: ['Put on my workout clothes', 'Walk for 10 minutes', 'Stretch for 5 minutes', 'Do 10 squats', 'Pick which days I will exercise']
  };

  let qs = null;
  const fresh = () => ({ type: 'project', title: '', step: '', pages: 0, more: false, why: '', finish: '', date: '' });
  const section = (title, icon, ...kids) => UI.card({ title, icon }, h('div', { class: 'stack' }, kids));

  function save(startNow) {
    const q = qs;
    if (!q.title.trim()) { UI.toast('Give it a name first.', { tone: 'danger' }); return; }
    if (!q.step.trim()) { UI.toast('Pick a first step, or type one.', { tone: 'danger' }); return; }
    const none = q.date === 'none';
    const rec = Quests.create({
      type: q.type, title: q.title, why: q.why, definitionOfDone: q.finish,
      deadline: q.date && !none ? q.date : '', nextAction: q.step, totalPages: q.pages
    });
    if (!rec) { UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger', ms: 5000 }); return; }
    if (none) Store.update('quests', rec.id, { noDeadline: true });
    qs = null;
    if (startNow) {
      QuestsDetail.startFlow(rec.id, () => go('#/quests/' + rec.id));
    } else {
      UI.toast('Saved as an idea. It rests for ' + Quests.COOLING_DAYS + ' days.', { tone: 'success' });
      go('#/quests');
    }
  }

  function render(root) {
    if (!qs) qs = fresh();
    const q = qs;

    const titleCtl = Pick.chips({
      items: NAMES[q.type], value: q.title, ownOpen: true, aria: 'Quest name',
      own: { label: '✍️ Type a name', placeholder: q.type === 'book' ? 'Book title' : 'e.g. Finish my study notes' },
      onChange: (v) => { q.title = v; }
    });
    const stepCtl = Pick.chips({
      items: STEPS[q.type], value: q.step, aria: 'First step',
      own: { placeholder: 'One small, concrete step' },
      onChange: (v) => { q.step = v; }
    });

    root.append(
      backLink('#/quests', '‹ Quests'),
      UI.pageHeader('New quest', 'Type, name, first step. That is all.'),
      section('What kind?', '🎯',
        h('div', { class: 'btn-group' }, TYPES.map(([id, label]) => UI.chip(label, {
          active: q.type === id,
          onClick: () => { if (q.type !== id) { q.type = id; q.step = ''; q.finish = ''; } refresh(); }
        })))),
      gap(),
      section('Name', '🏷️', titleCtl.el));

    if (q.type === 'book') {
      root.append(gap(), section('How many pages? (0 = not sure yet)', '📖',
        Pick.stepper({ value: q.pages, min: 0, max: 5000, step: 10, aria: 'Total pages', onChange: (v) => { q.pages = v; } }).el));
    }

    root.append(gap(), section('The first tiny step', '👣', stepCtl.el), gap());

    if (!q.more) {
      root.append(UI.button('➕ Add more details (optional)', { block: true, onClick: () => { q.more = true; refresh(); } }));
    } else {
      const whyCtl = Pick.chips({
        items: Pick.WHY, value: q.why, later: true, aria: 'Why it matters',
        own: { multiline: true, placeholder: 'In my own words' }, onChange: (v) => { q.why = v; }
      });
      const finCtl = Pick.finishLine({ type: q.type, value: q.finish, onChange: (v) => { q.finish = v; } });
      const dateCtl = Pick.chips({
        items: Pick.dateItems([7, 14, 30, 90], true), value: q.date, later: true, aria: 'Target date',
        own: { label: '🔎 Pick date', type: 'date' }, onChange: (v) => { q.date = v; }
      });
      root.append(
        section('Why does this matter?', '💭', whyCtl.el), gap(),
        section('What does "done" look like?', '🏁', finCtl.el), gap(),
        section('Target date', '📅', dateCtl.el));
    }

    root.append(
      gap(16),
      UI.button('▶️ Start now', { variant: 'primary', block: true, onClick: () => save(true) }),
      gap(),
      UI.button('💡 Save as idea (rests ' + Quests.COOLING_DAYS + ' days)', { block: true, onClick: () => save(false) }),
      gap(),
      UI.button('Cancel', { variant: 'ghost', onClick: () => { qs = null; go('#/quests'); } }),
      h('p', { class: 'muted', style: 'margin-top:8px', text: 'Skipped details can be added later on the quest page.' }));
  }

  return { render };
})();