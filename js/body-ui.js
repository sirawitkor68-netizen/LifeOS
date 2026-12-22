/* LifeOS body-ui.js: the Body card on the Eat screen, the log form, and the Today nudge. */
window.BodyUI = (() => {
  'use strict';
  const { h } = UI;
  const B = Body;

  const refresh = () => LifeOSApp.refresh();
  const fail = () => UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger' });
  const kg = (n) => Number(n).toFixed(1);
  const sgn = (n, unit) => (Math.abs(n) < 0.05 ? '0.0' : (n > 0 ? '+' : '-') + kg(Math.abs(n))) + ' ' + unit;

  /* ---------- log / edit form ---------- */
  // rec: the entry to edit, or null for a new one.
  function openForm(rec) {
    const last = B.latest();
    const profileW = Eat.config().weight;
    const lastFat = B.fatTrend();
    const startW = rec ? rec.weight : (!last && profileW > 0 ? profileW : '');
    const startMethod = rec ? rec.method : (lastFat ? lastFat.method : '');

    const date = h('input', { type: 'date', value: rec ? rec.date : B.today(), max: B.today(), 'aria-label': 'Date' });
    const weight = h('input', {
      type: 'text', inputmode: 'decimal', value: startW === '' ? '' : kg(startW),
      placeholder: last ? 'Last: ' + kg(last.weight) : 'kg', 'aria-label': 'Weight in kg'
    });
    const fat = h('input', {
      type: 'text', inputmode: 'decimal', value: rec && rec.fat ? kg(rec.fat) : '',
      placeholder: 'optional', 'aria-label': 'Body fat percent'
    });
    const opts = [['', 'Not sure']].concat(B.METHODS.map((x) => [x.id, x.label]));
    const method = h('select', { 'aria-label': 'How body fat was measured' },
      opts.map(([v, l]) => h('option', { value: v, selected: v === startMethod }, l)));
    const err = h('p', { class: 'muted', text: '' });

    const m = UI.modal({
      title: rec ? 'Edit weigh-in' : 'Log weight',
      content: h('div', { class: 'stack' },
        h('label', { class: 'field' }, 'Date', date),
        h('label', { class: 'field' }, 'Weight (kg)', weight),
        h('label', { class: 'field' }, 'Body fat % (optional)', fat),
        h('label', { class: 'field' }, 'How was body fat measured? (optional)', method),
        h('p', { class: 'muted eat-small', text: 'Body fat from scales and tape methods can be off by several points. Use the same method each time and watch the trend.' }),
        err),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        UI.button('Save', {
          variant: 'primary',
          onClick: () => {
            const res = B.save({ date: date.value, weight: weight.value, fat: fat.value, method: method.value }, rec ? rec.id : '');
            if (!res.ok) { err.textContent = res.error; return; }
            m.close();
            UI.toast(res.updated ? 'Updated that day' : 'Weight saved', { tone: 'success' });
            refresh();
          }
        })
      ]
    });
  }

  function askRemove(r) {
    UI.confirm({
      title: 'Remove this entry?',
      message: kg(r.weight) + ' kg on ' + B.dayLabel(r.date, true) + '.',
      confirmText: 'Remove'
    }).then((ok) => {
      if (!ok) return;
      if (B.remove(r.id)) refresh(); else fail();
    });
  }

  function entryRow(r) {
    const fatText = r.fat > 0 ? 'Fat ' + kg(r.fat) + '%' + (r.method ? ' (' + B.methodLabel(r.method) + ')' : '') : '';
    return h('div', { class: 'eat-entry' },
      h('div', { class: 'eat-entry-top' },
        h('span', { class: 'eat-time', text: B.dayLabel(r.date) }),
        h('span', { class: 'eat-name muted', text: fatText }),
        h('span', { class: 'eat-kcal', text: kg(r.weight) + ' kg' })),
      h('div', { class: 'eat-entry-actions' },
        h('button', { type: 'button', class: 'btn btn-sm', onClick: () => openForm(r) }, 'Edit'),
        h('button', { type: 'button', class: 'btn btn-sm', onClick: () => askRemove(r) }, 'Remove')));
  }

  /* ---------- the card ---------- */
  function card() {
    const tr = B.trend();
    const kids = [];
    if (!tr) {
      kids.push(h('p', { class: 'muted', text: 'Log your weight now and then. A week-long trend says much more than any single day. Body fat % is optional.' }));
    } else {
      if (tr.now) {
        kids.push(h('p', { class: 'body-big' }, kg(tr.now.avg), h('span', { class: 'eat-unit', text: ' kg, 7-day average' })),
          h('p', { class: 'muted eat-small', text: 'From ' + tr.now.n + (tr.now.n === 1 ? ' weigh-in' : ' weigh-ins') + ' in the last 7 days.' }));
      } else {
        kids.push(h('p', { class: 'body-big' }, kg(tr.latest.weight), h('span', { class: 'eat-unit', text: ' kg, latest' })),
          h('p', { class: 'muted eat-small', text: 'Last weigh-in: ' + B.dayLabel(tr.latest.date, true) + '. Nothing in the last 7 days yet.' }));
      }
      if (tr.weekChange !== null) kids.push(h('p', { class: 'eat-line', text: 'Vs the week before: ' + sgn(tr.weekChange, 'kg') }));
      if (tr.sinceFirst !== null) {
        kids.push(h('p', { class: 'eat-line', text: 'Since your first entry (' + B.dayLabel(tr.first.date, true) + ', ' + kg(tr.first.weight) + ' kg): ' + sgn(tr.sinceFirst, 'kg') }));
      }
      const ft = B.fatTrend();
      if (ft) {
        kids.push(h('p', { class: 'eat-line', text: 'Body fat: ' + kg(ft.latest.fat) + '%' + (ft.method ? ' (' + B.methodLabel(ft.method) + ')' : '') + ' on ' + B.dayLabel(ft.latest.date) }));
        if (ft.change !== null) kids.push(h('p', { class: 'eat-line', text: 'Same-method change: ' + sgn(ft.change, 'points') + ' over ' + ft.count + ' readings' }));
        if (ft.otherMethods) kids.push(h('p', { class: 'muted eat-small', text: 'Readings from other methods are not compared.' }));
      }
      kids.push(h('p', { class: 'muted eat-small', text: 'Weight bounces 1 to 2 kg a day from water alone. That is normal. Watch the trend, not one day.' }));
    }
    kids.push(h('div', { class: 'eat-quick' }, UI.button('➕ Log weight', { variant: 'primary', onClick: () => openForm(null) })));
    if (tr) {
      kids.push(h('p', { class: 'eat-line body-head', text: 'Recent entries' }),
        h('div', {}, B.list().slice(0, 8).map(entryRow)));
    }
    return UI.card({ title: 'Body', icon: '⚖️' }, kids);
  }

  // One gentle line on Today when the last weigh-in is 7 or more days old. Null otherwise.
  function nudge() {
    const d = B.daysSince();
    if (d === null || d < 7) return null;
    return h('div', { class: 'body-nudge' },
      h('p', { text: 'A weigh-in this week? Totally optional.' }),
      UI.button('Log weight', { onClick: () => openForm(null) }));
  }

  return { card, nudge, openForm };
})();
