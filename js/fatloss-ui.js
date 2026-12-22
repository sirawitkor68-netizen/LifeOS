/* LifeOS fatloss-ui.js: the Fat-loss plan card on the Eat screen and the planner pop-up. */
window.FatLossUI = (() => {
  'use strict';
  const { h } = UI;
  const F = FatLoss;
  const E = Eat;

  const refresh = () => LifeOSApp.refresh();
  const fail = () => UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger' });
  const kg = (n) => Number(n).toFixed(1);
  const sgn = (n) => (Math.abs(n) < 0.05 ? '0.0' : (n > 0 ? '+' : '-') + kg(Math.abs(n))) + ' kg';
  const note = (text) => h('div', { class: 'body-nudge' }, h('p', { text }));

  /* ---------- planner pop-up ---------- */
  function openPlan() {
    const c = F.config();
    const last = Body.latest();
    const ft = Body.fatTrend();
    const profileW = E.config().weight;
    const st = {
      weight: last ? kg(last.weight) : (profileW > 0 ? kg(profileW) : ''),
      fat: ft ? kg(ft.latest.fat) : '',
      goal: c.goal ? kg(c.goal) : '',
      pace: c.pace
    };
    const body = h('div', { class: 'stack' });
    const m = UI.modal({ title: 'Fat-loss plan', content: body, actions: [] });
    const field = (label, input) => h('label', { class: 'field' }, label, input);

    function drawForm(msg) {
      const text = (label, v, ph) => h('input', { type: 'text', inputmode: 'decimal', value: v, placeholder: ph, 'aria-label': label });
      const weight = text('Weight in kg', st.weight, 'kg');
      const fat = text('Body fat now in percent', st.fat, '%');
      const goal = text('Goal body fat in percent', st.goal, '%');
      const pace = h('select', { 'aria-label': 'Pace' },
        F.PACES.map((p) => h('option', { value: p.id, selected: p.id === st.pace }, p.label + ' (about ' + p.pct + '% of body weight a week)')));
      const err = h('p', { class: 'muted', text: msg || '' });
      body.replaceChildren(
        h('p', { class: 'muted', text: 'This works out a daily calorie target for losing body fat. It uses your profile from My target. Numbers are prefilled from your latest weigh-in when you have one.' }),
        field('Weight now (kg)', weight),
        field('Body fat now (%)', fat),
        field('Goal body fat (%)', goal),
        field('Pace', pace),
        h('p', { class: 'muted eat-small', text: 'Body fat from scales and tape methods can be off by several points. A goal measured the same way as your current number works best.' }),
        err,
        h('div', { class: 'btn-group' },
          UI.button('Cancel', { onClick: () => m.close() }),
          UI.button('Work it out', {
            variant: 'primary',
            onClick: () => {
              st.weight = weight.value; st.fat = fat.value; st.goal = goal.value; st.pace = pace.value;
              const p = F.parseInputs(st);
              if (!p.ok) { drawForm(p.error); return; }
              const res = F.compute(p.data);
              if (!res.ok) { drawForm(res.error); return; }
              drawResult(p.data, res);
            }
          })));
    }

    function drawResult(data, res) {
      const cur = E.config();
      const kids = [
        h('p', { class: 'eat-pick', text: 'Daily target: ' + E.fmt(res.target) + ' kcal' }),
        h('p', { class: 'eat-line', text: 'Maintenance is about ' + E.fmt(res.maintenance) + ' kcal, so this is a deficit of about ' + E.fmt(res.cut) + ' kcal a day.' }),
        h('p', { class: 'eat-line', text: 'Goal: ' + kg(data.goal) + '% body fat, at about ' + kg(res.goalWeight) + ' kg if you keep your muscle. That is about ' + kg(res.fatToLose) + ' kg of fat to lose.' }),
        h('p', { class: 'eat-line', text: 'Pace: about ' + res.kgWeek.toFixed(2) + ' kg a week, so roughly ' + res.weeks + ' weeks (around ' + Body.dayLabel(res.finish, true) + ').' })
      ];
      if (res.limited === 'cap') kids.push(note('That pace would need a deficit above 25% of your maintenance, so it is held at 25%. It takes a little longer.'));
      if (res.limited === 'bmr') kids.push(note('A bigger deficit would take you below your resting needs, so the target is held at that level. It takes a little longer.'));
      if (res.long) kids.push(note('That is a long road. A nearer first goal can feel better, and you can set the next one later.'));
      if (res.lowGoal) kids.push(note('A goal this low can be hard to reach and keep. Please talk to a doctor or dietitian before aiming for it.'));
      kids.push(
        h('p', { class: 'muted eat-small', text: 'This assumes all the weight you lose is fat. Enough protein and some strength training help you keep muscle. Estimates only, not medical advice. If you feel unwell, tired all the time or dizzy, eat more and see a professional.' }),
        h('p', { class: 'muted eat-small', text: 'Pressing Start plan changes your daily target from ' + (cur.target > 0 ? E.fmt(cur.target) : 'none') + ' to ' + E.fmt(res.target) + ' kcal, and your macros to protein ' + res.macros.protein + ' g, fat ' + res.macros.fat + ' g, carbs ' + res.macros.carbs + ' g.' }),
        h('div', { class: 'btn-group' },
          UI.button('Back', { onClick: () => drawForm('') }),
          UI.button('Start plan', {
            variant: 'primary',
            onClick: () => {
              if (F.start(data, res)) { m.close(); UI.toast('Plan started. Target ' + E.fmt(res.target) + ' kcal', { tone: 'success' }); refresh(); }
              else fail();
            }
          })));
      body.replaceChildren(...kids);
    }

    drawForm('');
  }

  function askStop() {
    UI.confirm({
      title: 'Stop the plan?',
      message: 'Your calorie target stays as it is. You can change it any time in My target.',
      confirmText: 'Stop plan'
    }).then((ok) => {
      if (!ok) return;
      if (F.stop()) refresh(); else fail();
    });
  }

  /* ---------- the card ---------- */
  function card() {
    const pr = F.progress();
    const kids = [];
    if (!pr) {
      kids.push(h('p', { class: 'muted', text: 'Work out a daily calorie target for losing body fat, at a pace you choose. It uses your profile and your latest weigh-in.' }),
        h('div', { class: 'eat-quick' }, UI.button('📉 Plan my fat loss', { variant: 'primary', onClick: openPlan })));
      return UI.card({ title: 'Fat-loss plan', icon: '📉' }, kids);
    }
    const c = pr.c;
    const pace = F.PACES.find((p) => p.id === c.pace);
    kids.push(
      h('p', { class: 'body-big' }, 'Goal ' + kg(c.goal) + '%', h('span', { class: 'eat-unit', text: ' body fat' })),
      h('p', { class: 'muted eat-small', text: 'Week ' + pr.week + ' | ' + (pace ? pace.label : '') + ' pace | started ' + (c.startDate ? Body.dayLabel(c.startDate, true) : '') + ' at ' + kg(c.startFat) + '% and ' + kg(c.startWeight) + ' kg' }));
    if (pr.ratio !== null) {
      kids.push(h('p', { class: 'eat-line', text: 'Latest body fat: ' + kg(pr.fatNow) + '%' + (pr.method ? ' (' + Body.methodLabel(pr.method) + ')' : '') + ' | ' + Math.round(pr.ratio * 100) + '% of the way' }),
        UI.progressBar(pr.ratio));
    } else {
      kids.push(h('p', { class: 'muted eat-line', text: 'Log a body fat % in the Body card to see your progress here.' }));
    }
    if (pr.weight > 0 && pr.weightMoved !== null) kids.push(h('p', { class: 'eat-line', text: 'Latest weight: ' + kg(pr.weight) + ' kg (' + sgn(pr.weightMoved) + ' since you started)' }));
    kids.push(h('p', { class: 'eat-line', text: 'Daily target now: ' + (E.config().target > 0 ? E.fmt(E.config().target) + ' kcal' : 'not set') }));
    if (pr.weightMoved !== null && Math.abs(pr.weightMoved) >= 2) {
      kids.push(note('Your weight has moved ' + kg(Math.abs(pr.weightMoved)) + ' kg since you started. Open Change plan to refresh your numbers. Your target only changes if you press Start plan again.'));
    }
    kids.push(h('p', { class: 'muted eat-small', text: 'Body fat readings can be off by several points. Compare readings from the same method. Estimates, not medical advice.' }),
      h('div', { class: 'eat-quick' },
        UI.button('Change plan', { onClick: openPlan }),
        UI.button('Stop plan', { variant: 'ghost', onClick: askStop })));
    return UI.card({ title: 'Fat-loss plan', icon: '📉' }, kids);
  }

  return { card };
})();
