/* LifeOS checkin.js: Evening check-in, one question per screen. Mostly taps.
   Steps: mood (tap a face), best thing, Main Quest, tomorrow, diary. The mood and diary are saved in Moods. */
window.CheckinUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const short = (s, n) => (s.length > (n || 34) ? s.slice(0, (n || 34) - 1) + '…' : s);
  const label = (text) => h('div', { class: 'form-label', text });
  const hourText = (n) => String(n).padStart(2, '0') + ':00';
  const todayKey = () => Store.todayKey();

  const BEST = ['🎓 Learned something', '✅ Finished a task', '👪 Time with family', '😊 Time with friends',
    '💪 Moved my body', '😴 Rested', '🍜 Good food', '🌤️ A calm moment'];
  const REASONS = ['😴 Too tired', '📚 Too much else', '🧱 Too big', '🤔 Did not know how to start', '🙈 Forgot', '🎈 Something came up'];

  let st = null;

  function fresh(prev) {
    const m = Days.mainItem();
    const p = prev || {};
    const info = Moods.info(todayKey());
    return {
      i: 0,
      moodId: info.moodId, diary: info.diary,
      best: p.best || '', bestOwn: !!p.bestText, bestText: p.bestText || '',
      main: p.mainDone || (m && m.done ? 'yes' : ''), reason: p.reason || '',
      tom: null, tomOwn: false, tomText: ''
    };
  }

  const stepList = () => ['mood', 'best', Days.mainItem() ? 'main' : null, 'tomorrow', 'diary'].filter(Boolean);
  const advance = () => { st.i = Math.min(st.i + 1, stepList().length - 1); refresh(); };
  const leave = () => { st = null; location.hash = '#/today'; };

  function start(prev) { st = fresh(prev); location.hash = '#/checkin'; }

  function tomPick() {
    if (st.tomOwn) return st.tomText.trim() ? { kind: 'text', id: '', text: st.tomText.trim() } : null;
    return st.tom;
  }

  /* ---------- screens ---------- */
  const textInput = (value, aria, placeholder, onInput) => h('input', {
    type: 'text', maxlength: 140, value, 'aria-label': aria, placeholder, onInput: (e) => onInput(e.target.value)
  });

  function stepMood(root) {
    root.append(h('div', { class: 'stack' },
      label('How was your day, overall?'),
      MoodsUI.picker(st.moodId, (id) => { st.moodId = id; advance(); }),
      UI.button('🎨 Edit my moods', { variant: 'ghost', onClick: () => { location.hash = '#/moods'; } })));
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

  function stepDiary(root) {
    root.append(h('div', { class: 'stack' },
      label('Anything you want to remember about today? (optional)'),
      MoodsUI.diaryInput(st.diary, (v) => { st.diary = v; }),
      h('p', { class: 'muted', text: 'It stays on this device. Read it again any time from the Mood calendar in My stats.' })));
  }

  const STEPS = {
    mood:     [stepMood,     () => { st.moodId = ''; }],
    best:     [stepBest,     () => { st.best = ''; st.bestText = ''; st.bestOwn = false; }],
    main:     [stepMain,     () => { st.main = ''; st.reason = ''; }],
    tomorrow: [stepTomorrow, () => { st.tom = null; st.tomOwn = false; st.tomText = ''; }],
    diary:    [stepDiary,    () => { st.diary = ''; }]
  };

  /* ---------- finishing ---------- */
  function finish() {
    const wasDone = !!Days.checkin();
    const tom = tomPick();
    const res = Days.saveCheckin({
      best: st.best, bestText: st.bestText.trim(),
      mainDone: st.main, reason: st.main === 'no' ? st.reason : ''
    }, tom);
    if (!res.saved) { UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger', ms: 5000 }); return; }
    const mres = Moods.setEntry(todayKey(), { moodId: st.moodId, diary: st.diary });
    if (!mres.ok) UI.toast('Check-in saved, but the mood and diary were not: ' + mres.error, { tone: 'danger', ms: 6000 });
    if (st.main === 'yes') Days.completeMain();   // marks "my own" Main Quests done; tasks and quests stay as they are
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
  function summaryText(c, info) {
    const mood = info.moodId ? Moods.byId(info.moodId) : null;
    return [
      mood ? mood.name : '',
      c.best ? c.best : '',
      c.bestText ? '"' + c.bestText + '"' : '',
      info.diary ? '📖 Diary saved' : ''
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
      const info = Moods.info(todayKey());
      return UI.card({ title: 'Evening check-in', icon: '🌙' },
        h('p', { text: '✅ Done for today.' }),
        h('div', { class: 'mood-sum' },
          info.moodId ? MoodsUI.face(Moods.byId(info.moodId), 56) : null,
          h('p', { class: 'muted', text: summaryText(c, info) })),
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
