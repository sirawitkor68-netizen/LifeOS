/* LifeOS pick.js: tap-don't-type building blocks.
   chips(): suggestion chips + "Write my own" + "Decide later".
   stepper(): number with - and + buttons.
   finishLine(): sentence templates whose blanks are filled by taps. */
window.Pick = (() => {
  'use strict';
  const { h } = UI;

  const WHY = ['Better grades', 'Save money', 'Feel healthier', 'My future', 'Learn something new', 'Just for fun'];
  const WORDS = { 7: '1 week', 14: '2 weeks', 30: '1 month', 60: '2 months', 90: '3 months', 180: '6 months' };
  const norm = (items) => (items || []).map((x) => (typeof x === 'string' ? { label: x, value: x } : x));

  // Date chips such as "In 1 week". The "No date" chip has the value "none".
  function dateItems(offsets, noDate) {
    const today = Store.todayKey();
    const items = offsets.map((d) => ({ label: '📅 In ' + (WORDS[d] || d + ' days'), value: Quests.addDays(today, d) }));
    if (noDate) items.push({ label: '♾️ No date', value: 'none' });
    return items;
  }

  /* ---------- chips ---------- */
  // o: { items, value, first, ownOpen, own: false | { label, type, placeholder, multiline }, later, aria, onChange(value, info) }
  // get() returns the chosen value, the typed text, or '' (nothing chosen / decide later).
  function chips(o) {
    const items = norm(o.items);
    const ownOpt = o.own === false ? null
      : Object.assign({ label: '✍️ Write my own', type: 'text', placeholder: '', multiline: false }, o.own || {});
    let sel = '', own = false, text = '', later = false;
    const v = o.value == null ? '' : String(o.value);
    if (v && items.some((x) => x.value === v)) sel = v;
    else if (v && ownOpt) { own = true; text = v; }
    else if (o.first && items.length) sel = items[0].value;
    if (ownOpt && (!items.length || (o.ownOpen && !sel))) own = true;

    const input = ownOpt
      ? (ownOpt.multiline ? h('textarea', { rows: 3 }) : h('input', { type: ownOpt.type, maxlength: ownOpt.type === 'text' ? 140 : null }))
      : null;
    const get = () => (own ? text.trim() : sel);
    const fire = () => { if (o.onChange) o.onChange(get(), { own, later }); };
    const row = h('div', { class: 'btn-group' });

    if (input) {
      input.setAttribute('placeholder', ownOpt.placeholder || '');
      input.setAttribute('aria-label', o.aria || ownOpt.label);
      input.value = text;
      text = input.value;
      const typed = () => { text = input.value; fire(); };
      input.addEventListener('input', typed);
      input.addEventListener('change', typed);
    }

    function redraw() {
      const kids = items.map((it) => UI.chip(it.label, {
        active: !own && sel === it.value,
        onClick: () => { sel = !own && sel === it.value ? '' : it.value; own = false; later = false; redraw(); fire(); }
      }));
      if (ownOpt && items.length) {
        kids.push(UI.chip(ownOpt.label, {
          active: own,
          onClick: () => {
            if (own) return;
            own = true; later = false;
            if (!text && sel && sel !== 'none') { input.value = sel; text = input.value; }
            sel = '';
            redraw(); fire();
            setTimeout(() => input.focus(), 30);
          }
        }));
      }
      if (o.later) {
        kids.push(UI.chip('🤷 Decide later', {
          active: later,
          onClick: () => { later = !later; if (later) { sel = ''; own = false; } redraw(); fire(); }
        }));
      }
      row.replaceChildren(...kids);
      if (input) input.hidden = !own;
    }

    redraw();
    return { el: h('div', { class: 'stack' }, row, input), get, isLater: () => later };
  }

  /* ---------- number stepper ---------- */
  // o: { value, min, max, step, aria, onChange(n) }
  function stepper(o) {
    const min = Number.isFinite(o.min) ? o.min : 0;
    const max = Number.isFinite(o.max) ? o.max : 9999;
    const step = o.step || 1;
    const clamp = (x) => Math.max(min, Math.min(max, Math.round(Number(x) || min)));
    let n = clamp(o.value);
    const input = h('input', { type: 'number', inputmode: 'numeric', 'aria-label': o.aria || 'Number' });
    input.value = String(n);
    const fire = () => { if (o.onChange) o.onChange(n); };
    const set = (x) => { n = clamp(x); input.value = String(n); fire(); };
    input.addEventListener('input', () => { if (input.value !== '') { n = clamp(input.value); fire(); } });
    input.addEventListener('change', () => set(input.value));
    const btn = (label, aria, d) => h('button', { type: 'button', class: 'btn stepper-btn', 'aria-label': aria, onClick: () => set(n + d) }, label);
    return { el: h('div', { class: 'stepper' }, btn('−', 'Less', -step), input, btn('+', 'More', step)), get: () => n };
  }

  /* ---------- finish-line templates ---------- */
  const TEMPLATES = {
    project: [
      { t: 'I can show it is finished by {date}' },
      { t: 'I have done {n} steps by {date}', n: { def: 5, step: 1, max: 99 } },
      { t: 'I have handed it in by {date}' },
      { t: 'It is good enough to use by {date}' }
    ],
    book: [
      { t: 'Read to the last page by {date}' },
      { t: 'Read {n} pages every day', n: { def: 10, step: 5, max: 500 } },
      { t: 'Read {n} chapters by {date}', n: { def: 3, step: 1, max: 99 } }
    ],
    fitness: [
      { t: 'Exercise {n} times a week', n: { def: 3, step: 1, max: 14 } },
      { t: 'Finish {n} sessions by {date}', n: { def: 10, step: 1, max: 365 } },
      { t: 'Reach my goal by {date}' }
    ]
  };

  // o: { type, value, onChange(text) }. get() returns the finished sentence or ''.
  function finishLine(o) {
    const list = TEMPLATES[o.type] || TEMPLATES.project;
    const st = { idx: -1, own: false, later: false, text: '', n: 1, date: Quests.addDays(Store.todayKey(), 30) };
    if (o.value) { st.own = true; st.text = String(o.value); }
    const fmt = (k) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', dateStyle: 'medium' }).format(new Date(k + 'T00:00:00Z'));
    const fill = () => list[st.idx].t.replace('{n}', String(st.n)).replace('{date}', st.date ? fmt(st.date) : 'a date I choose');
    const get = () => (st.idx >= 0 ? fill() : st.own ? st.text.trim() : '');
    const fire = () => { if (o.onChange) o.onChange(get()); };
    const label = (t) => h('div', { class: 'form-label', text: t });

    const row = h('div', { class: 'btn-group' });
    const detail = h('div', { class: 'stack' });
    const preview = h('p', { class: 'next-text' });
    const input = h('input', { type: 'text', maxlength: 140, placeholder: 'e.g. Pass the quiz with 80%', 'aria-label': 'My finish line' });
    input.value = st.text;
    input.addEventListener('input', () => { st.text = input.value; fire(); });

    function redraw() {
      const kids = list.map((t, i) => UI.chip(t.t.replace('{n}', '…').replace('{date}', '…'), {
        active: st.idx === i,
        onClick: () => { st.idx = st.idx === i ? -1 : i; st.own = false; st.later = false; st.n = t.n ? t.n.def : 1; redraw(); fire(); }
      }));
      kids.push(UI.chip('✍️ Write my own', {
        active: st.own,
        onClick: () => { st.own = !st.own; st.idx = -1; st.later = false; redraw(); fire(); if (st.own) setTimeout(() => input.focus(), 30); }
      }));
      kids.push(UI.chip('🤷 Decide later', {
        active: st.later,
        onClick: () => { st.later = !st.later; if (st.later) { st.idx = -1; st.own = false; } redraw(); fire(); }
      }));
      row.replaceChildren(...kids);

      detail.replaceChildren();
      if (st.idx >= 0) {
        const t = list[st.idx];
        const upd = () => { preview.textContent = '→ ' + fill(); fire(); };
        if (t.t.includes('{n}')) {
          detail.append(h('div', {}, label('How many?'),
            stepper({ value: st.n, min: 1, max: t.n.max, step: t.n.step, aria: 'How many', onChange: (v) => { st.n = v; upd(); } }).el));
        }
        if (t.t.includes('{date}')) {
          const d = h('input', { type: 'date', 'aria-label': 'Pick a date' });
          d.value = st.date;
          const setD = () => { st.date = d.value; upd(); };
          d.addEventListener('input', setD);
          d.addEventListener('change', setD);
          detail.append(h('div', {}, label('By when?'), d));
        }
        preview.textContent = '→ ' + fill();
        detail.append(preview);
      }
      input.hidden = !st.own;
    }

    redraw();
    return { el: h('div', { class: 'stack' }, row, detail, input), get, isLater: () => st.later };
  }

  return { WHY, dateItems, chips, stepper, finishLine };
})();