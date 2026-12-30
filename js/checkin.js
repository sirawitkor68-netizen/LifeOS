/* LifeOS checkin.js: Evening check-in, one question per screen. Mostly taps. */
window.CheckinUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const short = (s, n) => (s.length > (n || 34) ? s.slice(0, (n || 34) - 1) + '…' : s);
  const label = (text) => h('div', { class: 'form-label', text });
  const hourText = (n) => String(n).padStart(2, '0') + ':00';

  const MOODS = [[1, '😞', 'Rough'], [2, '😕', 'Meh'], [3, '😐', 'Okay'], [4, '🙂', 'Good'], [5, '😄', 'Great']];
  const ENERGY = [[1, '😴', 'Drained'], [2, '🥱', 'Low'], [3, '😌', 'Okay'], [4, '⚡', 'Good'], [5, '🔥', 'Full']];
  const BEST = ['🎓 Learned something', '✅ Finished a task', '👪 Time with family', '😊 Time with friends',
    '💪 Moved my body', '😴 Rested', '🍜 Good food', '🌤️ A calm moment'];
  const REASONS = ['😴 Too tired', '📚 Too much else', '🧱 Too big', '🤔 Did not know how to start', '🙈 Forgot', '🎈 Something came up'];
  const BEDTIMES = ['21:30', '22:00', '22:30', '23:00', '23:30', '00:00'];

  let st = null;

  function fresh(prev) {
    const m = Days.mainItem();
    const p = prev || {};
    const bed = p.bedtime || Store.settings().lastBedtime || '';
    return {
      i: 0,
      mood: p.mood || 0, energy: p.energy || 0,
      best: p.best || '', bestOwn: !!p.bestText, bestText: p.bestText || '',
      main: p.mainDone || (m && m.done ? 'yes' : ''), reason: p.reason || '',
      tom: null, tomOwn: false, tomText: '',
      bedtime: bed, bedPick: !!bed && !BEDTIMES.includes(bed)
    };
  }

  const stepList = () => ['mood', 'energy', 'best', Days.mainItem() ? 'main' : null, 'tomorrow', 'bed'].filter(Boolean);
  const advance = () => { st.i = Math.min(st.i + 1, stepList().length - 1); refresh(); };
  const leave = () => { st = null; location.hash = '#/today'; };

  function start(prev) { st = fresh(prev); location.hash = '#/checkin'; }

  function tomPick() {
    if (st.tomOwn) return st.tomText.trim() ? { kind: 'text', id: '', text: st.tomText.trim() } : null;
    return st.tom;
  }

  /* ---------- screens ---------- */
  function scale(items, value, onPick) {
    return h('div', { class: 'faces', role: 'group' }, items.map(([n, emoji, text]) => h('button', {
      type: 'button', class: 'face' + (value === n ? ' on' : ''),
      'aria-pressed': value === n ? 'true' : 'false', 'aria-label': text,
      onClick: () => onPick(n)
    },
      h('span', { class: 'face-e', 'aria-hidden': 'true', text: emoji }),
      h('span', { class: 'face-t', text }))));
  }

  const textInput = (value, aria, placeholder, onInput) => h('input', {
    type: 'text', maxlength: 140, value, 'aria-label': aria, placeholder, onInput: (e) => onInput(e.target.value)
  });

  function stepMood(root) {
    root.append(h('div', { class: 'stack' },
      label('How was your day, overall?'),
      scale(MOODS, st.mood, (n) => { st.mood = n; advance(); })));
  }

  function stepEnergy(root) {
    root.append(h('div', { class: 'stack' },
      label('How is your energy right now?'),
      scale(ENERGY, st.energy, (n) => { st.energy = n; advance(); })));
  }

  function stepBest(root) {
    root.append(h('div', { class: 'stack' },
      label('What was the best thing today?'),
      h('div', { class: 'btn-group' },
        BEST.map((b) => UI.chip(b, { active: st.best === b, onClick: () => { st.best = st.best === b ? '' : b; refresh(); } })),
        UI.chip('✍️ Add my words', { active: st.bestOwn, onClick: () => { st.bestOwn = !st.bestOwn; refresh(); } })),
      st.bestOwn ? textInput(st.bestText, 'Best thing today, in my words', 'Optional, a few words', (v) => { st.bestText = v; }) : null));
  }

  function stepMain(root) {
    const m = Days.mainItem();
    if (!m) return;
    root.append(h('div', { class: 'stack' },
      label('Did you do your Main Quest?'),
      h('p', { class: 'next-text', text: '🎯 ' + m.title }),
      h('div', { class: 'btn-group' },
        UI.chip('✅ Yes', { active: st.main === 'yes', onClick: () => { st.main = 'yes'; st.reason = ''; refresh(); } }),
        UI.chip('❌ Not today', { active: st.main === 'no', onClick: () => { st.main = 'no'; refresh(); } })),
      st.main === 'yes' ? h('p', { text: '🎉 Nice work!' }) : null,
      st.main === 'no'
        ? h('div', { class: 'stack' },
            h('p', { class: 'muted', text: 'That is okay. What got in the way? (optional)' }),
            h('div', { class: 'btn-group' }, REASONS.map((r) => UI.chip(r, {
              active: st.reason === r, onClick: () => { st.reason = st.reason === r ? '' : r; refresh(); }
            }))))
        : null));
  }

  function stepTomorrow(root) {
    const sugg = Days.mainSuggestions();
    const same = (s) => !st.tomOwn && st.tom && st.tom.kind === s.kind && st.tom.id === s.id;
    root.append(h('div', { class: 'stack' },
      label("What could tomorrow's Main Quest be? (optional)"),
      sugg.length ? null : h('p', { class: 'muted', text: 'No quests or tasks yet. Write your own, or skip.' }),
      h('div', { class: 'btn-group' },
        sugg.map((s) => UI.chip(short(s.label), {
          active: same(s),
          onClick: () => { st.tom = same(s) ? null : { kind: s.kind, id: s.id, text: s.text }; st.tomOwn = false; refresh(); }
        })),
        UI.chip('✍️ Write my own', { active: st.tomOwn, onClick: () => { st.tomOwn = !st.tomOwn; st.tom = null; refresh(); } })),
      st.tomOwn ? textInput(st.tomText, "Tomorrow's Main Quest", 'e.g. Hand in the form', (v) => { st.tomText = v; }) : null,
      h('p', { class: 'muted', text: 'You can change it in the morning.' })));
  }

  function stepBed(root) {
    root.append(h('div', { class: 'stack' },
      label('What time do you plan to go to bed?'),
      h('div', { class: 'btn-group' },
        BEDTIMES.map((t) => UI.chip('🛏️ ' + t, {
          active: !st.bedPick && st.bedtime === t, onClick: () => { st.bedtime = t; st.bedPick = false; refresh(); }
        })),
        UI.chip('🕐 Pick time', { active: st.bedPick, onClick: () => { st.bedPick = true; refresh(); } })),
      st.bedPick
        ? h('input', { type: 'time', value: st.bedtime, 'aria-label': 'Bedtime', onChange: (e) => { st.bedtime = e.target.value; } })
        : null));
  }

  const STEPS = {
    mood:     [stepMood,     () => { st.mood = 0; }],
    energy:   [stepEnergy,   () => { st.energy = 0; }],
    best:     [stepBest,     () => { st.best = ''; st.bestText = ''; st.bestOwn = false; }],
    main:     [stepMain,     () => { st.main = ''; st.reason = ''; }],
    tomorrow: [stepTomorrow, () => { st.tom = null; st.tomOwn = false; st.tomText = ''; }],
    bed:      [stepBed,      () => { st.bedtime = ''; st.bedPick = false; }]
  };

  /* ---------- finishing ---------- */
  function finish() {
    const wasDone = !!Days.checkin();
    const tom = tomPick();
    const res = Days.saveCheckin({
      mood: st.mood || null, energy: st.energy || null,
      best: st.best, bestText: st.bestText.trim(),
      mainDone: st.main, reason: st.main === 'no' ? st.reason : '',
      bedtime: st.bedtime
    }, tom);
    if (!res.saved) { UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger', ms: 5000 }); return; }
    if (st.main === 'yes') Days.completeMain();   // marks "my own" Main Quests done; tasks and quests stay as they are
    if (st.bedtime) Store.saveSettings({ lastBedtime: st.bedtime });
    if (tom && !res.tomorrowOk) UI.toast('Check-in saved, but tomorrow\'s Main Quest was not.', { tone: 'danger', ms: 5000 });
    UI.celebrate('Day wrapped up');
    if (!wasDone) setTimeout(() => DayBrief.openTomorrow(), 700);
    leave();
  }

  function render(root) {
    if (!st) st = fresh();
    const steps = stepList();
    if (st.i > steps.length - 1) st.i = steps.length - 1;
    const key = steps[st.i];
    const last = st.i === steps.length - 1;

    root.append(
      QX.backLink('#/today', '‹ Today'),
      UI.pageHeader('Evening check-in', '🌙 Question ' + (st.i + 1) + ' of ' + steps.length),
      UI.progressBar((st.i + 1) / steps.length),
      gap(16));
    STEPS[key][0](root);

    const bar = h('div', { class: 'btn-group' });
    if (st.i > 0) bar.append(UI.button('Back', { onClick: () => { st.i -= 1; refresh(); } }));
    bar.append(UI.button(last ? '🌙 Finish' : 'Next ➡️', { variant: 'primary', onClick: last ? finish : advance }));
    root.append(gap(16), bar, gap(),
      h('div', { class: 'btn-group' },
        UI.button('🤷 Decide later', { variant: 'ghost', onClick: () => { STEPS[key][1](); if (last) finish(); else advance(); } }),
        UI.button('Cancel', { variant: 'ghost', onClick: leave })));
  }

  /* ---------- card on Today ---------- */
  function summaryText(c) {
    const mood = MOODS.find((x) => x[0] === c.mood);
    const en = ENERGY.find((x) => x[0] === c.energy);
    return [
      mood ? mood[1] + ' ' + mood[2] : '',
      en ? en[1] + ' energy: ' + en[2] : '',
      c.best ? c.best : '',
      c.bestText ? '"' + c.bestText + '"' : '',
      c.bedtime ? '🛏️ ' + c.bedtime : ''
    ].filter(Boolean).join('  |  ') || 'Nothing recorded, and that is fine.';
  }

  function pickTime() {
    const m = UI.modal({
      title: '⏰ When should the check-in open?',
      content: h('div', { class: 'btn-group' }, [17, 18, 19, 20, 21, 22].map((n) => UI.chip(hourText(n), {
        active: Days.checkinHour() === n,
        onClick: () => { Store.saveSettings({ checkinHour: n }); m.close(); refresh(); }
      }))),
      actions: [UI.button('Close', { onClick: () => m.close() })]
    });
  }

  function card() {
    const c = Days.checkin();
    if (c) {
      return UI.card({ title: 'Evening check-in', icon: '🌙' },
        h('p', { text: '✅ Done for today.' }),
        h('p', { class: 'muted', text: summaryText(c) }),
        gap(10),
        UI.button('✏️ Update', { onClick: () => start(c) }));
    }
    const due = Days.checkinDue();
    return UI.card({ title: 'Evening check-in', icon: '🌙', class: due ? 'main-card' : '' },
      h('p', { text: due ? 'How was your day? About a minute, mostly taps.' : 'Opens at ' + hourText(Days.checkinHour()) + '. You can also do it early.' }),
      gap(10),
      h('div', { class: 'btn-group' },
        UI.button(due ? '🌙 Start check-in' : '🌙 Do it now', { variant: due ? 'primary' : '', onClick: () => start() }),
        UI.button('⏰ Change time', { onClick: pickTime })));
  }

  return { render, card, start };
})();