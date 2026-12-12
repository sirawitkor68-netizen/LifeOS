/* LifeOS plan.js: "Plan my day" in 3 steps. Almost all taps. */
window.PlanUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const short = (s, n) => (s.length > (n || 34) ? s.slice(0, (n || 34) - 1) + '…' : s);
  const label = (text) => h('div', { class: 'form-label', text });

  let st = null;
  const fresh = () => ({ step: 1, main: null, own: false, ownText: '', side: [] });

  function open() { st = fresh(); location.hash = '#/plan'; }
  function leave() { st = null; location.hash = '#/today'; }

  // The chosen Main Quest, or null
  function mainPick() {
    if (st.own && st.ownText.trim()) return { kind: 'text', id: '', text: st.ownText.trim() };
    return st.own ? null : st.main;
  }
  function sideIds() {
    const m = mainPick();
    return st.side.filter((id) => Tasks.get(id) && !(m && m.kind === 'task' && m.id === id));
  }

  function nav(root, text, onNext) {
    const bar = h('div', { class: 'btn-group' });
    if (st.step > 1) bar.append(UI.button('Back', { onClick: () => { st.step -= 1; refresh(); } }));
    bar.append(UI.button(text, { variant: 'primary', onClick: onNext }));
    root.append(gap(16), bar, gap(), UI.button('Cancel', { variant: 'ghost', onClick: leave }));
  }

  /* ---------- step 1: Main Quest ---------- */
  function stepMain(root) {
    const sugg = Days.mainSuggestions();
    const isSel = (s) => !st.own && st.main && st.main.kind === s.kind && st.main.id === s.id;
    root.append(h('div', { class: 'stack' },
      label('What is your ONE most important thing today?'),
      sugg.length ? null : h('p', { class: 'muted', text: 'No quests or tasks yet. Write your own below.' }),
      h('div', { class: 'btn-group' },
        sugg.map((s) => UI.chip(short(s.label), {
          active: isSel(s),
          onClick: () => { st.main = { kind: s.kind, id: s.id, text: s.text }; st.own = false; refresh(); }
        })),
        UI.chip('✍️ Write my own', { active: st.own, onClick: () => { st.own = true; st.main = null; refresh(); } }),
        UI.chip('🤷 Decide later', { onClick: () => { st.main = null; st.own = false; st.step = 2; refresh(); } })),
      st.own
        ? h('input', {
            type: 'text', maxlength: 120, value: st.ownText, 'aria-label': 'My Main Quest',
            placeholder: 'e.g. Finish the maths worksheet',
            onInput: (e) => { st.ownText = e.target.value; }
          })
        : null));
    nav(root, 'Next ➡️', () => {
      if (st.own && !st.ownText.trim()) { UI.toast('Type it, pick another one, or tap Decide later', { tone: 'danger' }); return; }
      st.step = 2;
      refresh();
    });
  }

  /* ---------- step 2: Side Quests ---------- */
  function stepSide(root) {
    const m = mainPick();
    const cands = Days.sideCandidates(m && m.kind === 'task' ? m.id : '');
    const toggle = (id) => {
      if (st.side.includes(id)) st.side = st.side.filter((x) => x !== id);
      else if (st.side.length >= 3) { UI.toast('Three is plenty. Untick one first.'); return; }
      else st.side.push(id);
      refresh();
    };
    root.append(h('div', { class: 'stack' },
      label('Pick up to 3 small tasks (' + st.side.length + '/3)'),
      cands.length
        ? h('div', { class: 'btn-group' }, cands.map((t) => UI.chip(Tasks.typeOf(t).emoji + ' ' + short(t.title), {
            active: st.side.includes(t.id), onClick: () => toggle(t.id)
          })))
        : h('p', { class: 'muted', text: 'No open tasks yet. Add one below, or skip this step.' }),
      h('div', { class: 'btn-group' },
        UI.chip('➕ New task', {
          onClick: () => TaskForm.open({
            choice: 'today',
            onDone: (t) => { if (st.side.length < 3) st.side.push(t.id); refresh(); }
          })
        }),
        UI.chip('🤷 Decide later', { onClick: () => { st.side = []; st.step = 3; refresh(); } }))));
    nav(root, 'Next ➡️', () => { st.step = 3; refresh(); });
  }

  /* ---------- step 3: Google Calendar (optional) ---------- */
  function calendarItems() {
    const today = Store.todayKey();
    const withDate = (t) => ({ ...t, dueDate: t.dueDate && t.dueDate >= today ? t.dueDate : today });
    const items = [];
    const m = mainPick();
    if (m && m.kind === 'task') {
      const t = Tasks.get(m.id);
      if (t) items.push(['🎯', withDate(t)]);
    } else if (m) {
      items.push(['🎯', { title: m.text, dueDate: today, dueTime: '', type: 'personal', questId: m.kind === 'quest' ? m.id : '' }]);
    }
    sideIds().forEach((id) => items.push(['🗡️', withDate(Tasks.get(id))]));
    return items;
  }

  function stepCalendar(root) {
    const items = calendarItems();
    root.append(h('div', { class: 'stack' },
      label('Add to Google Calendar? (optional)'),
      items.length
        ? items.map(([icon, t]) => UI.button('📆 ' + icon + ' ' + short(t.title, 28), {
            block: true, onClick: () => window.open(Tasks.calendarUrl(t), '_blank', 'noopener')
          }))
        : h('p', { class: 'muted', text: 'Nothing chosen yet, so there is nothing to add. That is fine.' }),
      h('p', { class: 'muted', text: 'Each button opens Google Calendar with the event filled in. Tasks without a time become all-day events.' })));
    nav(root, '✅ Finish planning', finishPlan);
  }

  function finishPlan() {
    const m = mainPick();
    const rec = Days.setPlan({
      mainKind: m ? m.kind : '', mainId: m ? m.id : '', mainText: m ? m.text : '', sideIds: sideIds()
    });
    if (!rec) { UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger', ms: 5000 }); return; }
    UI.celebrate('Day planned');
    leave();
  }

  /* ---------- screen ---------- */
  function render(root) {
    if (!st) st = fresh();
    root.append(
      QX.backLink('#/today', '‹ Today'),
      UI.pageHeader('Plan my day', 'Step ' + st.step + ' of 3'),
      UI.progressBar(st.step / 3),
      gap(16));
    if (st.step === 1) stepMain(root);
    else if (st.step === 2) stepSide(root);
    else stepCalendar(root);
  }

  return { render, open };
})();