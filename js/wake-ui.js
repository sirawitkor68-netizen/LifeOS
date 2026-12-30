/* LifeOS wake-ui.js: the Wake-up card on Today. */
window.WakeUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const fail = () => UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger' });

  function save(time) {
    const first = !Wake.forDate(Wake.today());
    if (Wake.logToday(time)) {
      if (first) setTimeout(() => DayBrief.openToday(), 300); UI.toast('Logged ' + time + ' ☀️', { tone: 'success' }); refresh(); }
    else fail();
  }

  // Between 00:00 and 03:59 we check first: it may be a late night, not a wake-up.
  function imUp() {
    const t = Wake.nowTime();
    if (Number(t.slice(0, 2)) < 4) { askEarly(t); return; }
    save(t);
  }

  function askEarly(t) {
    const m = UI.modal({
      title: 'Waking up, or still up?',
      content: h('p', { class: 'muted', text: 'It is ' + t + ' right now. Should this count as your wake-up?' }),
      actions: [
        UI.button('Still up', { onClick: () => m.close() }),
        UI.button('Waking up', { variant: 'primary', onClick: () => { m.close(); save(t); } })
      ]
    });
  }

  function editTime(start) {
    const input = h('input', { type: 'time', value: start, 'aria-label': 'Wake-up time' });
    const err = h('p', { class: 'muted', text: '' });
    const m = UI.modal({
      title: 'Wake-up time',
      content: h('div', { class: 'stack' },
        h('label', { class: 'field' }, 'What time did you get up today?', input), err),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        UI.button('Save', {
          variant: 'primary',
          onClick: () => {
            if (!Wake.validTime(input.value)) { err.textContent = 'Pick a time first.'; return; }
            m.close();
            save(input.value);
          }
        })
      ]
    });
  }

  function pauseAsk() {
    const c = Wake.config();
    UI.confirm({
      title: 'Pause wake-up goals?',
      message: 'For 7 days your target stays at ' + c.target + ' and nothing is counted. Good for sick days or travel. You can resume any time.',
      confirmText: 'Pause 7 days'
    }).then((ok) => {
      if (!ok) return;
      if (Wake.pause()) refresh(); else fail();
    });
  }

  function offer(c, n) {
    const next = Wake.proposal();
    if (!next) return null;
    return h('div', { class: 'wake-offer' },
      h('p', { text: 'You hit ' + c.target + ' on ' + n + ' of the last 7 days. Try ' + next + '?' }),
      h('div', { class: 'btn-group' },
        UI.button('Yes, ' + next, {
          variant: 'primary',
          onClick: () => {
            if (Wake.acceptMove()) { UI.toast('New target: ' + next, { tone: 'success' }); refresh(); } else fail();
          }
        }),
        UI.button('Not yet', {
          onClick: () => {
            if (Wake.declineMove()) { UI.toast('No rush. Target stays ' + c.target + '.'); refresh(); } else fail();
          }
        })));
  }

  function dots(days, n) {
    return h('span', { class: 'wake-dots', role: 'img', 'aria-label': n + ' of the last 7 days' },
      days.map((d) => h('span', {
        class: 'wake-dot' + (d.hit ? ' on' : '') + (d.paused ? ' paused' : '') + (!d.counted && !d.paused ? ' old' : '')
      })));
  }

  function card() {
    const c = Wake.config();
    const rec = Wake.forDate(Wake.today());
    const days = Wake.week();
    const n = Wake.hitCount();
    const paused = Wake.paused();
    const kids = [];

    kids.push(h('p', {
      class: 'wake-big',
      text: rec ? 'Up at ' + rec.time + (Wake.isHit(rec) ? ' ✓' : '') : 'Target ' + c.target
    }));
    kids.push(h('p', { class: 'muted', text: (rec ? 'Target ' + c.target + ' | ' : '') + 'Goal ' + c.goal }));

    kids.push(h('div', { class: 'wake-actions' }, rec
      ? UI.button('Edit time', { onClick: () => editTime(rec.time) })
      : [
          UI.button("☀️ I'm up", { variant: 'primary', block: true, onClick: imUp }),
          UI.button('Set time myself', { variant: 'ghost', onClick: () => editTime(c.target) })
        ]));

    kids.push(h('div', { class: 'wake-row' }, dots(days, n), h('span', { text: n + ' of last 7 days' })));
    if (days.some((d) => !d.counted && !d.paused)) {
      kids.push(h('p', { class: 'muted wake-note', text: 'Counting fresh since your last change.' }));
    }

    if (paused) {
      kids.push(h('p', { class: 'wake-note', text: 'Paused until ' + Wake.dayLabel(c.pausedUntil) + '. Your target stays at ' + c.target + '.' }));
      kids.push(h('div', { class: 'wake-actions' },
        UI.button('Resume now', { onClick: () => { if (Wake.resume()) refresh(); else fail(); } })));
    } else {
      const o = offer(c, n);
      if (o) kids.push(o);
      kids.push(h('div', { class: 'wake-actions' }, UI.button('Pause 7 days', { variant: 'ghost', onClick: pauseAsk })));
    }

    return UI.card({ title: 'Wake-up', icon: '⏰', class: 'wake-card' }, kids);
  }

  return { card, imUp };
})();
