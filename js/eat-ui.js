/* LifeOS eat-ui.js: the Eat screen (#/eat) and the small Eat card on Today. */
window.EatUI = (() => {
  'use strict';
  const { h } = UI;
  const E = Eat;

  const refresh = () => LifeOSApp.refresh();
  const go = (hash) => { location.hash = hash; };
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const fail = () => UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger' });

  function quickAdd(n) {
    if (E.add({ kcal: n })) { UI.toast('Added ' + E.fmt(n) + ' kcal', { tone: 'success' }); refresh(); } else fail();
  }
  const chips = () => h('div', { class: 'eat-quick' },
    [100, 250, 500].map((n) => h('button', { type: 'button', class: 'chip', onClick: () => quickAdd(n) }, '+' + n)));

  function macroBanners(t, c) {
    const out = [];
    [['FAT', t.fat, c.fat], ['CARBS', t.carbs, c.carbs]].forEach(([label, v, goal]) => {
      if (goal > 0 && v > goal) {
        out.push(h('div', { class: 'eat-banner over', role: 'status', text: label + ' OVER by ' + E.fmt(v - goal) + ' g' }));
      }
    });
    return out;
  }

  function banner(s) {
    if (s.id === 'over') return h('div', { class: 'eat-banner over', role: 'status', text: 'OVER by ' + E.fmt(s.over) + ' kcal' });
    if (s.id === 'close') return h('div', { class: 'eat-banner close', role: 'status', text: 'Almost at target: ' + E.fmt(s.left) + ' kcal left' });
    return null;
  }
  const barBox = (s, ratio) => h('div', { class: 'eat-bar' + (s.id === 'over' ? ' eat-over' : s.id === 'close' ? ' eat-close' : '') },
    UI.progressBar(ratio));

  function macros(t, c) {
    const part = (label, v, goal) => label + ' ' + E.fmt(v) + (goal > 0 ? ' / ' + E.fmt(goal) : '') + ' g';
    const kids = [h('p', { class: 'eat-line', text: part('Protein', t.protein, c.protein) })];
    if (c.protein > 0) kids.push(UI.progressBar(t.protein / c.protein));
    const row = (label, v, goal) => {
      const over = goal > 0 && v > goal;
      const out = [h('p', { class: 'eat-line' + (over ? ' eat-red' : ''), text: part(label, v, goal) + (over ? '  OVER by ' + E.fmt(v - goal) + ' g' : '') })];
      if (goal > 0) out.push(barBox({ id: over ? 'over' : 'ok' }, v / goal));
      return out;
    };
    kids.push(...row('Fat', t.fat, c.fat), ...row('Carbs', t.carbs, c.carbs));
    return kids;
  }

  /* ---------- entry fields (add and edit) ---------- */
  function fields(init) {
    const val = (k) => (init && init[k] ? String(init[k]) : '');
    const num = (label, k) => h('input', { type: 'number', inputmode: 'numeric', min: '0', value: val(k), 'aria-label': label });
    const note = h('input', { type: 'text', maxlength: '60', value: init && init.note ? init.note : '', placeholder: 'e.g. Chicken rice', 'aria-label': 'What was it?' });
    const kcal = num('Calories', 'kcal');
    const protein = num('Protein in grams', 'protein');
    const fat = num('Fat in grams', 'fat');
    const carbs = num('Carbs in grams', 'carbs');
    return {
      all: [note, kcal, protein, fat, carbs],
      values: () => ({ note: note.value, kcal: kcal.value, protein: protein.value, fat: fat.value, carbs: carbs.value }),
      nodes: h('div', { class: 'stack' },
        h('label', { class: 'field' }, 'What was it? (optional)', note),
        h('label', { class: 'field' }, 'Calories (kcal). Leave empty to work it out from the macros', kcal),
        h('div', { class: 'eat-grid' },
          h('label', { class: 'field' }, 'Protein (g)', protein),
          h('label', { class: 'field' }, 'Fat (g)', fat),
          h('label', { class: 'field' }, 'Carbs (g)', carbs)))
    };
  }

  function openEdit(r) {
    const f = fields(r);
    const err = h('p', { class: 'muted', text: '' });
    const m = UI.modal({
      title: 'Edit entry',
      content: h('div', { class: 'stack' }, f.nodes, err),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        UI.button('Save', {
          variant: 'primary',
          onClick: () => {
            const p = E.parseEntry(f.values());
            if (!p.ok) { err.textContent = p.error; return; }
            if (E.update(r.id, f.values())) { m.close(); refresh(); } else fail();
          }
        })
      ]
    });
  }

  function askRemove(r) {
    UI.confirm({
      title: 'Remove this entry?',
      message: E.fmt(r.kcal) + ' kcal' + (r.note ? ' (' + r.note + ')' : '') + ' at ' + E.timeOf(r) + '.',
      confirmText: 'Remove'
    }).then((ok) => {
      if (!ok) return;
      if (E.remove(r.id)) refresh(); else fail();
    });
  }

  function entryRow(r) {
    const parts = [];
    if (r.protein) parts.push('P ' + r.protein);
    if (r.fat) parts.push('F ' + r.fat);
    if (r.carbs) parts.push('C ' + r.carbs);
    return h('div', { class: 'eat-entry' },
      h('div', { class: 'eat-entry-top' },
        h('span', { class: 'eat-time', text: E.timeOf(r) }),
        h('span', { class: 'eat-name', text: r.note || 'Food' }),
        h('span', { class: 'eat-kcal', text: E.fmt(r.kcal) + ' kcal' })),
      parts.length ? h('div', { class: 'muted eat-small', text: parts.join(' | ') + ' g' }) : null,
      h('div', { class: 'eat-entry-actions' },
        h('button', { type: 'button', class: 'btn btn-sm', onClick: () => openEdit(r) }, 'Edit'),
        h('button', { type: 'button', class: 'btn btn-sm', onClick: () => askRemove(r) }, 'Remove'),
        h('button', { type: 'button', class: 'btn btn-sm', onClick: () => EatMealsUI.openSave(r) }, 'Save as meal')));
  }

  /* ---------- cards on the Eat screen ---------- */
  function summaryCard(t, c, s) {
    const kids = [h('p', { class: 'eat-big' + (s.id === 'over' ? ' over' : '') }, E.fmt(t.kcal), h('span', { class: 'eat-unit', text: ' kcal eaten' }))];
    if (s.id === 'none') {
      kids.push(h('p', { class: 'muted eat-line', text: 'No target yet. You can still log what you eat.' }));
    } else {
      kids.push(h('p', { class: 'eat-line', text: 'Target ' + E.fmt(c.target) + (s.id === 'over' ? '' : ' | ' + E.fmt(s.left) + ' left today') }));
      const b = banner(s);
      if (b) kids.push(b);
      kids.push(barBox(s, t.kcal / c.target));
    }
    kids.push(...macroBanners(t, c), ...macros(t, c));
    const avg = E.recentAverage();
    if (avg) {
      kids.push(h('p', { class: 'muted eat-small', text: 'Recent average: ' + E.fmt(avg.avg) + ' kcal a day over ' + avg.days + ' logged ' + (avg.days === 1 ? 'day' : 'days') + '. One big day does not undo a week.' }));
    }
    return UI.card({ title: 'Today', icon: '🍚', class: 'eat-card' }, kids);
  }

  function addCard() {
    const f = fields(null);
    const msg = h('p', { class: 'muted eat-small', text: '' });
    function submit() {
      const p = E.parseEntry(f.values());
      if (!p.ok) { msg.textContent = p.error; return; }
      if (E.add(f.values())) { UI.toast('Added ' + E.fmt(p.data.kcal) + ' kcal', { tone: 'success' }); refresh(); } else fail();
    }
    f.all.forEach((el) => el.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); }));
    return UI.card({ title: 'Add food', icon: '➕' },
      h('p', { class: 'muted eat-small', text: 'Quick add calories only:' }),
      chips(),
      gap(10),
      f.nodes,
      msg,
      gap(10),
      UI.button('Add', { variant: 'primary', block: true, onClick: submit }));
  }

  function entriesCard(list) {
    return UI.card({ title: "Today's entries", icon: '📋' },
      list.length ? h('div', {}, list.map(entryRow)) : h('p', { class: 'muted', text: 'Nothing logged yet today.' }));
  }

  function targetCard(c) {
    const kids = [];
    if (c.target > 0) {
      kids.push(h('p', { class: 'eat-line', text: 'Daily target: ' + E.fmt(c.target) + ' kcal' }));
      if (c.protein || c.fat || c.carbs) {
        kids.push(h('p', { class: 'eat-line', text: 'Protein ' + E.fmt(c.protein) + ' g | Fat ' + E.fmt(c.fat) + ' g | Carbs ' + E.fmt(c.carbs) + ' g' }));
      }
      if (c.bmr > 0 && c.target < c.bmr) {
        kids.push(h('p', { class: 'muted eat-small', text: 'Your target is below your estimated resting needs (about ' + E.fmt(c.bmr) + ' kcal). A doctor or dietitian can help you check what suits you.' }));
      }
      kids.push(h('p', { class: 'muted eat-small', text: 'Targets are estimates, not medical advice.' }));
    } else {
      kids.push(h('p', { class: 'muted', text: 'Set a target to see how much is left each day.' }));
    }
    kids.push(gap(8), UI.button(c.target > 0 ? 'Change target' : '🎯 Set my target', {
      variant: c.target > 0 ? undefined : 'primary', onClick: EatSetup.open
    }));
    return UI.card({ title: 'My target', icon: '🎯' }, kids);
  }

  function render(root) {
    const c = E.config();
    const day = E.today();
    const t = E.totals(day);
    const s = E.status(t.kcal, c.target);
    root.append(
      UI.pageHeader('Eat', 'Calories and macros'),
      EatSummary.card(t, c, s), gap(),
      EatMealsUI.card(), gap(),
      addCard(), gap(),
      entriesCard(E.entries(day)), gap(),
      targetCard(c), gap(),
      FatLossUI.card(), gap(),
      BodyUI.card());
  }

  /* ---------- small card on Today ---------- */
  function todayCard() {
    const c = E.config();
    const t = E.totals(E.today());
    const s = E.status(t.kcal, c.target);
    const kids = [];
    if (s.id === 'none') {
      kids.push(h('p', { class: 'eat-big' }, E.fmt(t.kcal), h('span', { class: 'eat-unit', text: ' kcal eaten' })),
        h('p', { class: 'muted eat-line', text: 'No target yet.' }));
    } else if (s.id === 'over') {
      kids.push(h('p', { class: 'eat-big over', text: 'OVER by ' + E.fmt(s.over) + ' kcal' }),
        h('p', { class: 'eat-line', text: 'Eaten ' + E.fmt(t.kcal) + ' of ' + E.fmt(c.target) }));
    } else {
      kids.push(h('p', { class: 'eat-big' }, E.fmt(s.left), h('span', { class: 'eat-unit', text: ' kcal left' })),
        h('p', { class: 'eat-line', text: 'Eaten ' + E.fmt(t.kcal) + ' of ' + E.fmt(c.target) }));
      const b = banner(s);
      if (b && s.id === 'close') kids.push(b);
    }
    if (c.protein > 0) kids.push(h('p', { class: 'eat-line', text: 'Protein ' + E.fmt(t.protein) + ' / ' + E.fmt(c.protein) + ' g' }));
    kids.push(...macroBanners(t, c), chips());
    const mealChips = EatMealsUI.todayChips();
    if (mealChips) kids.push(mealChips);
    const nudge = BodyUI.nudge();
    if (nudge) kids.push(nudge);
    kids.push(gap(10), UI.button('Open Eat', { onClick: () => go('#/eat') }));
    return UI.card({ title: 'Eat', icon: '🍚', class: 'eat-card' }, kids);
  }

  return { render, todayCard };
})();
