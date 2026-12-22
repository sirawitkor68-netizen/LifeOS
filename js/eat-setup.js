/* LifeOS eat-setup.js: the "Daily target" pop-up (calories and macros). */
window.EatSetup = (() => {
  'use strict';
  const { h } = UI;
  const E = Eat;

  const refresh = () => LifeOSApp.refresh();
  const fail = () => UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger' });

  function open() {
    const c = E.config();
    const st = {
      sex: c.sex, age: c.age ? String(c.age) : '', height: c.height ? String(c.height) : '',
      weight: Body.latest() ? String(Body.latest().weight) : (c.weight ? String(c.weight) : ''), activity: c.activity
    };
    const body = h('div', { class: 'stack' });
    const m = UI.modal({ title: 'Daily target', content: body, actions: [] });
    const field = (label, input) => h('label', { class: 'field' }, label, input);

    function drawForm(msg) {
      const sexOpts = [['', 'Choose one']].concat(E.SEX.map((s) => [s.id, s.label]));
      const sex = h('select', { 'aria-label': 'Sex' },
        sexOpts.map(([v, l]) => h('option', { value: v, selected: v === st.sex }, l)));
      const age = h('input', { type: 'number', inputmode: 'numeric', value: st.age, placeholder: 'years', 'aria-label': 'Age' });
      const height = h('input', { type: 'number', inputmode: 'decimal', step: 'any', value: st.height, placeholder: 'cm', 'aria-label': 'Height in cm' });
      const weight = h('input', { type: 'number', inputmode: 'decimal', step: 'any', value: st.weight, placeholder: 'kg', 'aria-label': 'Weight in kg' });
      const act = h('select', { 'aria-label': 'Activity level' },
        E.ACTIVITY.map((a) => h('option', { value: a.id, selected: a.id === st.activity }, a.label)));
      const err = h('p', { class: 'muted', text: msg || '' });
      const read = () => {
        st.sex = sex.value; st.age = age.value; st.height = height.value; st.weight = weight.value; st.activity = act.value;
      };
      body.replaceChildren(
        h('p', { class: 'muted', text: 'These numbers give a starting estimate. They stay on this device and are included in your backup file.' }),
        field('Sex (used in the formula)', sex),
        field('Age', age),
        field('Height (cm)', height),
        field('Weight (kg)', weight),
        field('Activity', act),
        err,
        h('div', { class: 'btn-group' },
          UI.button('Cancel', { onClick: () => m.close() }),
          UI.button('Work out my target', {
            variant: 'primary',
            onClick: () => {
              read();
              const est = E.estimate(st);
              if (!est.ok) { drawForm(est.error); return; }
              drawResult(est);
            }
          })),
        UI.button("I'll type my own target", { variant: 'ghost', onClick: () => { read(); drawResult(null); } }));
    }

    function drawResult(est) {
      const under18 = !!(est && est.under18);
      const suggested = est && !under18 ? est.suggested : 0;
      const weight = Number(st.weight) || c.weight || 0;
      const start = suggested || c.target || 0;
      const keepSaved = !suggested && c.target > 0;
      const base = keepSaved ? { protein: c.protein, fat: c.fat, carbs: c.carbs }
        : (start && !under18 ? E.macroDefaults(start, weight) : { protein: 0, fat: 0, carbs: 0 });

      const kids = [];
      if (suggested) {
        kids.push(
          h('p', { text: 'Resting needs (BMR): about ' + E.fmt(est.bmr) + ' kcal' }),
          h('p', { text: 'Daily maintenance: about ' + E.fmt(est.maintenance) + ' kcal' }),
          h('p', { class: 'eat-pick', text: 'Suggested target: ' + E.fmt(suggested) + ' kcal' }),
          h('p', { class: 'muted', text: est.floored
            ? 'Maintenance minus 400 would go below your resting needs, so this is held at that level.'
            : 'That is maintenance minus 400.' }));
      } else if (under18) {
        kids.push(h('p', { text: 'For under 18s we do not suggest a calorie target. You can set your own, or ask a doctor or dietitian.' }));
      } else {
        kids.push(h('p', { text: 'Type the daily target you want to aim for.' }));
      }
      kids.push(h('p', { class: 'muted', text: 'This is an estimate, not medical advice.' }));

      const num = (label, v) => h('input', { type: 'number', inputmode: 'numeric', value: v ? String(v) : '', 'aria-label': label });
      const kcalIn = num('Daily target in kcal', start);
      const pIn = num('Protein in grams', base.protein);
      const fIn = num('Fat in grams', base.fat);
      const cIn = num('Carbs in grams', base.carbs);
      const macroIn = [[pIn, 'protein'], [fIn, 'fat'], [cIn, 'carbs']];
      // Until you type in a macro box yourself, it follows the calorie number.
      macroIn.forEach(([el]) => el.addEventListener('input', () => { el.dataset.t = '1'; }));
      if (!under18) {
        kcalIn.addEventListener('input', () => {
          const n = E.parseTarget(kcalIn.value);
          if (n === null) return;
          const d = E.macroDefaults(n, weight);
          macroIn.forEach(([el, k]) => { if (!el.dataset.t) el.value = d[k] ? String(d[k]) : ''; });
        });
      }
      const err = h('p', { class: 'muted', text: '' });

      kids.push(
        h('label', { class: 'field' }, 'Daily target (kcal)', kcalIn),
        h('p', { class: 'muted', text: weight > 0
          ? 'Starting macros: protein 1.8 g per kg of body weight, fat about 25% of calories, carbs the rest. Change any of them.'
          : 'Macro targets are optional. Leave a box empty to skip it.' }),
        h('div', { class: 'eat-grid' },
          h('label', { class: 'field' }, 'Protein (g)', pIn),
          h('label', { class: 'field' }, 'Fat (g)', fIn),
          h('label', { class: 'field' }, 'Carbs (g)', cIn)),
        err);
      kids.push(h('div', { class: 'btn-group' },
        UI.button('Back', { onClick: () => drawForm('') }),
        UI.button('Use this target', {
          variant: 'primary',
          onClick: () => {
            const n = E.parseTarget(kcalIn.value);
            if (n === null) { err.textContent = 'Pick a target between ' + E.fmt(E.MIN_TARGET) + ' and ' + E.fmt(E.MAX_TARGET) + ' kcal.'; return; }
            const p = E.grams(pIn.value);
            const f = E.grams(fIn.value);
            const cb = E.grams(cIn.value);
            if (p === null || f === null || cb === null) { err.textContent = 'Grams must be whole numbers from 0 to ' + E.MAX_G + '.'; return; }
            const profile = {
              sex: st.sex, age: Number(st.age) || 0, height: Number(st.height) || 0,
              weight: Number(st.weight) || 0, activity: st.activity
            };
            let patch;
            if (est && !under18) patch = { ...profile, bmr: est.bmr, maintenance: est.maintenance, source: n === suggested ? 'suggested' : 'own' };
            else if (est) patch = { ...profile, bmr: 0, maintenance: 0, source: 'own' };
            else patch = { source: 'own' };
            patch.target = n; patch.protein = p; patch.fat = f; patch.carbs = cb;
            if (E.saveConfig(patch)) { m.close(); UI.toast('Target saved: ' + E.fmt(n) + ' kcal', { tone: 'success' }); refresh(); } else fail();
          }
        })));
      body.replaceChildren(...kids);
    }

    drawForm('');
  }

  return { open };
})();
