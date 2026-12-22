/* LifeOS eat-meals-ui.js: the "My meals" card on the Eat screen and meal chips on Today. */
window.EatMealsUI = (() => {
  'use strict';
  const { h } = UI;
  const E = Eat;
  const M = Meals;

  const refresh = () => LifeOSApp.refresh();
  const fail = () => UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger' });
  let manage = false;   // "Edit meals" mode, remembered while the app is open

  function logMeal(m) {
    if (M.log(m.id)) { UI.toast('Added ' + m.name + ' (' + E.fmt(m.kcal) + ' kcal)', { tone: 'success' }); refresh(); }
    else fail();
  }
  const chip = (m) => h('button', { type: 'button', class: 'chip', onClick: () => logMeal(m) },
    m.name + ' | ' + E.fmt(m.kcal));

  /* ---------- add / edit form ---------- */
  function form(init) {
    const val = (k) => (init && init[k] ? String(init[k]) : '');
    const num = (label, k) => h('input', { type: 'number', inputmode: 'numeric', min: '0', value: val(k), 'aria-label': label });
    const name = h('input', { type: 'text', maxlength: String(M.MAX_NAME), value: init && init.name ? init.name : '', placeholder: 'e.g. Chicken rice', 'aria-label': 'Meal name' });
    const kcal = num('Calories', 'kcal');
    const protein = num('Protein in grams', 'protein');
    const fat = num('Fat in grams', 'fat');
    const carbs = num('Carbs in grams', 'carbs');
    return {
      values: () => ({ name: name.value, kcal: kcal.value, protein: protein.value, fat: fat.value, carbs: carbs.value }),
      nodes: h('div', { class: 'stack' },
        h('label', { class: 'field' }, 'Meal name', name),
        h('label', { class: 'field' }, 'Calories (kcal). Leave empty to work it out from the macros', kcal),
        h('div', { class: 'eat-grid' },
          h('label', { class: 'field' }, 'Protein (g)', protein),
          h('label', { class: 'field' }, 'Fat (g)', fat),
          h('label', { class: 'field' }, 'Carbs (g)', carbs)))
    };
  }

  // existing: a saved meal to edit, or null. seed: starting values for a new meal, or null.
  function openForm(existing, seed) {
    const f = form(existing || seed);
    const err = h('p', { class: 'muted', text: '' });
    const m = UI.modal({
      title: existing ? 'Edit meal' : 'New meal',
      content: h('div', { class: 'stack' }, f.nodes, err),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        UI.button('Save', {
          variant: 'primary',
          onClick: () => {
            const p = M.parse(f.values());
            if (!p.ok) { err.textContent = p.error; return; }
            const saved = existing ? M.update(existing.id, f.values()) : M.add(f.values());
            if (saved) { m.close(); UI.toast('Meal saved', { tone: 'success' }); refresh(); } else fail();
          }
        })
      ]
    });
  }

  // From a logged entry: "Save as meal"
  const openSave = (r) => openForm(null, { name: r.note || '', kcal: r.kcal, protein: r.protein, fat: r.fat, carbs: r.carbs });

  function askRemove(m) {
    UI.confirm({
      title: 'Remove this meal?',
      message: m.name + ' will leave your list. Entries you already logged are not changed.',
      confirmText: 'Remove'
    }).then((ok) => {
      if (!ok) return;
      if (M.remove(m.id)) refresh(); else fail();
    });
  }

  function manageRow(m) {
    const parts = [];
    if (m.protein) parts.push('P ' + m.protein);
    if (m.fat) parts.push('F ' + m.fat);
    if (m.carbs) parts.push('C ' + m.carbs);
    return h('div', { class: 'eat-meal' },
      h('div', { class: 'eat-entry-top' },
        h('span', { class: 'eat-name', text: m.name }),
        h('span', { class: 'eat-kcal', text: E.fmt(m.kcal) + ' kcal' })),
      parts.length ? h('div', { class: 'muted eat-small', text: parts.join(' | ') + ' g' }) : null,
      h('div', { class: 'eat-entry-actions' },
        h('button', { type: 'button', class: 'btn btn-sm', onClick: () => openForm(m, null) }, 'Edit'),
        h('button', { type: 'button', class: 'btn btn-sm', onClick: () => askRemove(m) }, 'Remove')));
  }

  /* ---------- the card ---------- */
  function card() {
    const meals = M.list();
    const kids = [];
    if (meals.length) kids.push(h('div', { class: 'eat-quick' }, meals.map(chip)));
    else kids.push(h('p', { class: 'muted', text: 'Save the foods you eat often. One tap then logs them with their calories and macros.' }));
    kids.push(h('div', { class: 'eat-quick' },
      UI.button('➕ Add a meal', { variant: 'primary', onClick: () => openForm(null, null) }),
      meals.length ? UI.button(manage ? 'Done' : 'Edit meals', { variant: 'ghost', onClick: () => { manage = !manage; refresh(); } }) : null));
    if (manage && meals.length) kids.push(h('div', { class: 'eat-list' }, meals.map(manageRow)));
    return UI.card({ title: 'My meals', icon: '⭐' }, kids);
  }

  // The 3 most used meals, for the small card on Today. Null if there are none.
  function todayChips() {
    const top = M.list().slice(0, 3);
    return top.length ? h('div', { class: 'eat-quick' }, top.map(chip)) : null;
  }

  return { card, todayChips, openSave };
})();
