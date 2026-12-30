/* LifeOS progress-ui.js: the Progress Board page. Charts are small hand-made SVGs (no library). */
window.ProgressUI = (() => {
  'use strict';
  const { h } = UI;
  const P = Progress;

  const NS = 'http://www.w3.org/2000/svg';
  const W = 300, H = 140, PX = 6, PT = 8, PB = 8;
  let range = 30;
  window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/progress')) range = 30; });

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const num = (n) => Number(n).toLocaleString('en-US');
  const kg = (n) => Number(n).toFixed(1);
  const sgn = (n, unit) => (Math.abs(n) < 0.05 ? '0.0' : (n > 0 ? '+' : '−') + kg(Math.abs(n))) + ' ' + unit;
  const dayText = (key) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(key + 'T12:00:00Z'));
  const note = (text) => h('p', { class: 'muted eat-small', style: 'margin-top:8px', text });
  const tip = (text) => UI.toast(text, { ms: 3000 });

  function el(tag, attrs) {
    const e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, String(attrs[k])));
    return e;
  }
  function svg(kids, aria) {
    const s = el('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'pg-svg', role: 'img', 'aria-label': aria });
    kids.forEach((k) => { if (k) s.appendChild(k); });
    return s;
  }
  function axis(dates) {
    const mid = dates[Math.floor((dates.length - 1) / 2)];
    return h('div', { class: 'axis' }, [dates[0], mid, dates[dates.length - 1]].map((d) => h('span', { text: dayText(d) })));
  }
  // Invisible full-height column per day: tap it to see that day.
  function hits(n, tipFn) {
    const slot = (W - 2 * PX) / n;
    const out = [];
    for (let i = 0; i < n; i++) {
      const r = el('rect', { x: PX + i * slot, y: 0, width: slot, height: H, class: 'pg-hit' });
      r.addEventListener('click', () => tip(tipFn(i)));
      out.push(r);
    }
    return out;
  }

  /* ---------- bar chart (calories) ---------- */
  function barChart(values, target, tipFn, aria, fixedMax) {
    const n = values.length;
    const max = fixedMax || Math.max(target || 0, ...values.filter((v) => v !== null), 1) * 1.1;
    const innerH = H - PT - PB;
    const slot = (W - 2 * PX) / n;
    const bw = Math.max(2, slot * 0.7);
    const y = (v) => PT + innerH - (v / max) * innerH;
    const kids = [el('line', { x1: PX, x2: W - PX, y1: H - PB, y2: H - PB, class: 'pg-axis' })];
    values.forEach((v, i) => {
      if (v === null) return;
      const top = y(v);
      kids.push(el('rect', {
        x: PX + i * slot + (slot - bw) / 2, y: top, width: bw, height: Math.max(2, H - PB - top),
        class: 'pg-bar' + (target > 0 && v > target ? ' over' : '')
      }));
    });
    if (target > 0) kids.push(el('line', { x1: PX, x2: W - PX, y1: y(target), y2: y(target), class: 'pg-target' }));
    kids.push(...hits(n, tipFn));
    return svg(kids, aria);
  }

  /* ---------- line chart (weight, body fat) ----------
     o: { n, lines: [{ values, connect, dots, line, cls, dotCls }], refs: [{ v, cls }], minPad, tip(i), aria } */
  function lineChart(o) {
    const nums = [];
    o.lines.forEach((l) => l.values.forEach((v) => { if (v !== null) nums.push(v); }));
    o.refs.forEach((r) => { if (r.v > 0) nums.push(r.v); });
    let lo = Math.min(...nums);
    let hi = Math.max(...nums);
    const pad = Math.max(o.minPad, (hi - lo) * 0.15);
    lo -= pad; hi += pad;
    const x = (i) => (o.n > 1 ? PX + (i / (o.n - 1)) * (W - 2 * PX) : W / 2);
    const y = (v) => PT + ((hi - v) / (hi - lo)) * (H - PT - PB);

    const kids = [el('line', { x1: PX, x2: W - PX, y1: H - PB, y2: H - PB, class: 'pg-axis' })];
    o.refs.forEach((r) => { if (r.v > 0) kids.push(el('line', { x1: PX, x2: W - PX, y1: y(r.v), y2: y(r.v), class: 'pg-target ' + (r.cls || '') })); });
    o.lines.forEach((l) => {
      if (l.line !== false) {
        let d = '';
        let pen = false;
        l.values.forEach((v, i) => {
          if (v === null) { if (!l.connect) pen = false; return; }
          d += (pen ? ' L ' : ' M ') + x(i).toFixed(1) + ' ' + y(v).toFixed(1);
          pen = true;
        });
        if (d) kids.push(el('path', { d: d.trim(), class: 'pg-line ' + (l.cls || '') }));
      }
      if (l.dots) {
        l.values.forEach((v, i) => {
          if (v !== null) kids.push(el('circle', { cx: x(i).toFixed(1), cy: y(v).toFixed(1), r: 3.5, class: 'pg-dot ' + (l.dotCls || '') }));
        });
      }
    });
    kids.push(...hits(o.n, o.tip));
    return svg(kids, o.aria);
  }

  /* ---------- cards ---------- */
  function caloriesCard() {
    const c = P.calories(range);
    if (!c.logged) {
      return UI.card({ title: 'Calories', icon: '🍚' },
        h('p', { class: 'muted', text: 'No food logged in this time yet. Log it from the Eat tab and the bars appear here.' }));
    }
    const tipFn = (i) => dayText(c.dates[i]) + ': ' + (c.values[i] === null ? 'nothing logged' : num(c.values[i]) + ' kcal'
      + (c.target > 0 && c.values[i] > c.target ? ' (over by ' + num(c.values[i] - c.target) + ')' : ''));
    const summary = c.counted
      ? 'Average ' + num(c.avg) + ' kcal over ' + c.counted + (c.counted === 1 ? ' logged day.' : ' logged days.')
        + (c.target > 0 ? ' ' + c.under + ' of ' + c.counted + ' at or under your ' + num(c.target) + ' target.' : ' Set a target in Eat to compare.')
      : 'Today is still going. The average starts once a day is finished.';
    return UI.card({ title: 'Calories', icon: '🍚' },
      h('p', { class: 'eat-line', text: summary }),
      barChart(c.values, c.target, tipFn, 'Calories per day'),
      axis(c.dates),
      note('Tap a day to see it. ' + (c.target > 0 ? 'The dashed line is your target; days over it are red. ' : '')
        + 'Days with nothing logged are left blank, not counted as zero. Today is not in the average until it is over.'));
  }

  function weightCard() {
    const w = P.weight(range);
    const logBtn = h('div', { class: 'eat-quick' }, UI.button('⚖️ Log weight', { onClick: () => BodyUI.openForm(null) }));
    if (!w.weighIns) {
      return UI.card({ title: 'Weight', icon: '⚖️' },
        h('p', { class: 'muted', text: w.latest
          ? 'No weigh-ins in this time. Your last one was ' + kg(w.latest.weight) + ' kg on ' + dayText(w.latest.date) + '.'
          : 'No weigh-ins yet. A week of them makes a useful trend.' }),
        logBtn);
    }
    const tipFn = (i) => dayText(w.dates[i]) + ': ' + (w.raw[i] === null ? 'no weigh-in' : 'weighed ' + kg(w.raw[i]) + ' kg')
      + (w.avg[i] === null ? '' : ', 7-day average ' + kg(w.avg[i]) + ' kg');
    return UI.card({ title: 'Weight', icon: '⚖️' },
      w.last !== null ? h('p', { class: 'body-big' }, kg(w.last), h('span', { class: 'eat-unit', text: ' kg, 7-day average' })) : null,
      w.change !== null ? h('p', { class: 'eat-line', text: 'Over this time: ' + sgn(w.change, 'kg') + ' (' + w.weighIns + ' weigh-ins)' })
        : h('p', { class: 'muted eat-line', text: 'Add a couple more weigh-ins to see a change.' }),
      lineChart({
        n: w.dates.length, minPad: 0.5, aria: 'Weight', tip: tipFn,
        refs: [{ v: w.goal, cls: 'goal' }],
        lines: [{ values: w.avg, connect: false }, { values: w.raw, line: false, dots: true }]
      }),
      axis(w.dates),
      note('The line is the 7-day average. Dots are single weigh-ins. Weight bounces 1 to 2 kg a day from water alone, so watch the line.'
        + (w.goal > 0 ? ' The dashed line is the goal weight from your fat-loss plan (about ' + kg(w.goal) + ' kg).' : '')),
      logBtn);
  }

  function fatCard() {
    const f = P.bodyFat(range);
    if (!f) {
      return UI.card({ title: 'Body fat %', icon: '📉' },
        h('p', { class: 'muted', text: 'No body fat readings yet. Add one when you log your weight. It is optional.' }));
    }
    const label = f.method ? ' (' + Body.methodLabel(f.method) + ')' : '';
    if (!f.count) {
      return UI.card({ title: 'Body fat %', icon: '📉' },
        h('p', { class: 'muted', text: 'No readings in this time. Your last' + label + ' was ' + kg(f.latest.fat) + '% on ' + dayText(f.latest.date) + '.' }));
    }
    const tipFn = (i) => dayText(f.dates[i]) + ': ' + (f.values[i] === null ? 'no reading' : kg(f.values[i]) + '%' + label);
    return UI.card({ title: 'Body fat %', icon: '📉' },
      h('p', { class: 'body-big' }, kg(f.last), h('span', { class: 'eat-unit', text: '%' + label + ', latest in this time' })),
      f.change !== null ? h('p', { class: 'eat-line', text: 'Over this time: ' + sgn(f.change, 'points') + ' (' + f.count + ' readings)' })
        : h('p', { class: 'muted eat-line', text: 'One reading so far. Two or more show a change.' }),
      lineChart({
        n: f.dates.length, minPad: 0.5, aria: 'Body fat percent', tip: tipFn,
        refs: [{ v: f.goal, cls: 'goal' }],
        lines: [{ values: f.values, connect: true, dots: true, dotCls: 'solid' }]
      }),
      axis(f.dates),
      note('Only readings with the same method as your latest are shown'
        + (f.hidden > 0 ? ' (' + f.hidden + (f.hidden === 1 ? ' reading from another method is hidden)' : ' readings from other methods are hidden)') : '')
        + '. Body fat can be off by several points, so the trend matters more than any one number.'
        + (f.goal > 0 ? ' The dashed line is your plan goal (' + kg(f.goal) + '%).' : '')));
  }

  /* ---------- meds and vitamins ---------- */
  function medsCard() {
    const p = P.meds(range);
    if (!p.items) {
      return UI.card({ title: 'Meds and vitamins', icon: '💊' },
        h('p', { class: 'muted', text: 'No medicines or vitamins on your list yet. Add them in More and the days you took them show here.' }),
        h('div', { class: 'eat-quick' }, UI.button('➕ Set up my list', { onClick: () => { location.hash = '#/meds'; } })));
    }
    if (!p.scheduledDays) {
      return UI.card({ title: 'Meds and vitamins', icon: '💊' },
        h('p', { class: 'muted', text: 'Nothing was scheduled in this time yet. Items count from the day you add them.' }));
    }
    const tipFn = (i) => dayText(p.dates[i]) + ': ' + (p.values[i] === null ? 'nothing scheduled' : p.done[i] + ' of ' + p.total[i] + ' taken');
    const summary = p.counted
      ? 'Everything taken on ' + p.allDays + ' of ' + p.counted + (p.counted === 1 ? ' finished day.' : ' finished days.')
        + ' At least one not ticked on ' + p.missDays + (p.missDays === 1 ? ' day.' : ' days.')
      : 'Today is still going. The counts start once a day is finished.';
    return UI.card({ title: 'Meds and vitamins', icon: '💊' },
      h('p', { class: 'eat-line', text: summary }),
      barChart(p.values, 0, tipFn, 'Meds and vitamins taken per day', 100),
      axis(p.dates),
      p.rows.length ? h('div', { style: 'margin-top:12px' }, p.rows.map((r) => h('div', { class: 'cat-row' },
        h('div', { class: 'cat-head' }, h('span', { text: Meds.slotOf(r.item.slot).icon + ' ' + r.item.name }), h('span', { text: 'taken ' + r.taken + ' of ' + r.sched + ' days' })),
        UI.progressBar(r.sched ? r.taken / r.sched : 0)))) : null,
      note('Tap a day to see it. A day you did not tick counts as not taken, even if you did not open the app. Days with nothing scheduled are left blank. Today is not counted until it is over. Each item counts from the day you added it, using its current days.'));
  }

  /* ---------- habits, wake-up, money ---------- */
  function habitsCard() {
    const p = P.habits(range);
    if (!p.tickedDays) {
      return UI.card({ title: 'Habits', icon: '💪' },
        h('p', { class: 'muted', text: 'No habits ticked in this time yet. Tick them on Today and the bars appear here.' }));
    }
    const tipFn = (i) => dayText(p.dates[i]) + ': ' + (p.values[i] === null ? 'nothing ticked'
      : p.ticks[i] + ' of ' + p.total + ' habits (' + p.values[i] + '%)');
    const lines = [
      'Ticked at least one habit on ' + p.tickedDays + ' of ' + p.dates.length + ' days.'
        + (p.counted ? ' Average ' + p.avg + '% of your habits on the days you ticked something.' : ' Today is still going.'),
      p.perfect > 0 ? 'All ' + p.total + ' habits on ' + p.perfect + (p.perfect === 1 ? ' day.' : ' days.') : ''
    ].filter(Boolean).join(' ');
    return UI.card({ title: 'Habits', icon: '💪' },
      h('p', { class: 'eat-line', text: lines }),
      barChart(p.values, 0, tipFn, 'Habits done per day', 100),
      axis(p.dates),
      h('div', { style: 'margin-top:12px' }, p.rows.map((r) => h('div', { class: 'cat-row' },
        h('div', { class: 'cat-head' }, h('span', { text: r.habit.emoji + ' ' + r.habit.label }), h('span', { text: r.count + ' of ' + p.dates.length + ' days' })),
        UI.progressBar(p.dates.length ? r.count / p.dates.length : 0)))),
      note('Tap a day to see it. Days with nothing ticked are left blank, not counted as 0%. Today is not in the average until it is over.'));
  }

  function wakeCard() {
    const w = P.wake(range);
    if (!w.count) {
      return UI.card({ title: 'Wake-up', icon: '☀️' },
        h('p', { class: 'muted', text: 'No wake-up times logged in this time yet. Tap I am up on Today and the dots appear here.' }));
    }
    const plotted = w.mins.map((m) => (m === null ? null : 1440 - m));
    const hitVals = plotted.map((v, i) => (w.hits[i] === true ? v : null));
    const missVals = plotted.map((v, i) => (w.hits[i] === false ? v : null));
    const tipFn = (i) => dayText(w.dates[i]) + ': ' + (w.mins[i] === null ? 'no time logged'
      : 'up at ' + Wake.fromMin(w.mins[i]) + (w.hits[i] ? ' (on target)' : ' (after the target)'));
    return UI.card({ title: 'Wake-up', icon: '☀️' },
      h('p', { class: 'eat-line', text: 'Average wake-up ' + Wake.fromMin(w.avg) + ' over ' + w.count + (w.count === 1 ? ' logged day' : ' logged days')
        + '. Earliest ' + Wake.fromMin(w.earliest) + '. ' + w.hitCount + ' of ' + w.count + ' at or before the target that day.' }),
      lineChart({
        n: w.dates.length, minPad: 15, aria: 'Wake-up time', tip: tipFn,
        refs: [{ v: 1440 - w.target }, { v: 1440 - w.goal, cls: 'goal' }],
        lines: [{ values: plotted, connect: false }, { values: hitVals, line: false, dots: true, dotCls: 'solid' }, { values: missVals, line: false, dots: true }]
      }),
      axis(w.dates),
      note('Higher on the chart means earlier. A solid dot is at or before that day target, a hollow dot is after it. Grey dashed line: your target now (' + Wake.fromMin(w.target)
        + '). Green dashed line: your goal (' + Wake.fromMin(w.goal) + '). Days with no time are left blank.'));
  }

  function moneyCard() {
    const m = P.money(range);
    const open = h('div', { class: 'eat-quick' }, UI.button('💰 Open Money', { onClick: () => { location.hash = '#/money'; } }));
    if (!m.count) {
      return UI.card({ title: 'Money', icon: '💰' }, h('p', { class: 'muted', text: 'No spending logged in this time yet.' }), open);
    }
    const tipFn = (i) => {
      const b = m.buckets[i];
      const when = m.weekly ? dayText(b.from) + ' to ' + dayText(b.to) : dayText(b.to);
      return when + ': ' + (m.values[i] === null ? 'nothing logged' : Money.fmt(m.values[i]));
    };
    return UI.card({ title: 'Money', icon: '💰' },
      h('p', { class: 'body-big' }, Money.fmt(m.total), h('span', { class: 'eat-unit', text: ' spent' })),
      h('p', { class: 'eat-line', text: 'About ' + Money.fmt(m.avgDay) + ' a day over ' + m.span + (m.span === 1 ? ' day' : ' days')
        + (m.income > 0 ? '. Income in this time: ' + Money.fmt(m.income) + '.' : '.') }),
      barChart(m.values, 0, tipFn, m.weekly ? 'Spending per week' : 'Spending per day'),
      axis(m.buckets.map((b) => b.from)),
      h('div', { style: 'margin-top:12px' }, m.cats.map((e) => h('div', { class: 'cat-row' },
        h('div', { class: 'cat-head' }, h('span', { text: e.cat.emoji + ' ' + e.cat.name }), h('span', { text: Money.fmt(e.total) })),
        UI.progressBar(m.total ? e.total / m.total : 0)))),
      note((m.weekly ? 'Each bar is one week. ' : 'Tap a day to see it. ') + 'Counts what you spent from your bank or card, and your own share of split bills. Transfers and what friends owe you are not included. Days with nothing logged are left blank.'),
      open);
  }

  /* ---------- screen ---------- */
  function render(root) {
    root.append(
      QX.backLink('#/more', '‹ More'),
      UI.pageHeader('Progress', 'Trends, not single days'),
      h('div', { class: 'btn-group' }, P.RANGES.map((r) => UI.chip(r.label, {
        active: range === r.id, onClick: () => { range = r.id; refresh(); }
      }))),
      gap(),
      caloriesCard(), gap(), weightCard(), gap(), fatCard(), gap(),
      habitsCard(), gap(), medsCard(), gap(), wakeCard(), gap(), moneyCard());
  }

  return { render };
})();
