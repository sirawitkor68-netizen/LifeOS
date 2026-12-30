/* LifeOS moods-ui.js: hand-drawn mood faces, the mood picker, the mood calendar (Stats),
   the day pop-up (read and edit the diary), and More > Moods and diary. */
window.MoodsUI = (() => {
  'use strict';
  const { h } = UI;

  const NS = 'http://www.w3.org/2000/svg';
  const INK = '#2B1B45';
  const BLOB = 'M50 5 C75 4 96 24 95 50 C94 77 74 96 49 95 C23 94 5 75 6 49 C7 24 26 6 50 5 Z';
  // dot: eye. line: a drawn stroke. fill: a filled shape. tear: a drop.
  const PARTS = {
    smile: [['dot', 36, 44], ['dot', 64, 44], ['line', 'M32 59 Q50 80 68 59']],
    joy: [['line', 'M29 48 Q36 38 43 48'], ['line', 'M57 48 Q64 38 71 48'], ['fill', 'M34 60 Q50 86 66 60 Z']],
    calm: [['line', 'M29 46 Q36 53 43 46'], ['line', 'M57 46 Q64 53 71 46'], ['line', 'M42 63 Q50 69 58 63']],
    meh: [['dot', 36, 46], ['dot', 64, 46], ['line', 'M38 66 L62 66']],
    sad: [['dot', 36, 48], ['dot', 64, 48], ['line', 'M36 70 Q50 56 64 70'], ['tear', 'M70 55 Q75 63 70 67 Q65 63 70 55 Z']],
    tired: [['line', 'M29 47 L43 47'], ['line', 'M57 47 L71 47'], ['fill', 'M45 66 a5 6 0 1 0 10 0 a5 6 0 1 0 -10 0 Z']],
    worried: [['line', 'M27 40 L43 34'], ['line', 'M73 40 L57 34'], ['dot', 36, 50], ['dot', 64, 50], ['line', 'M36 70 Q43 63 50 70 T64 70']],
    angry: [['line', 'M27 34 L44 43'], ['line', 'M73 34 L56 43'], ['dot', 37, 52], ['dot', 63, 52], ['line', 'M38 70 Q50 60 62 70']]
  };

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const label = (text) => h('div', { class: 'form-label', text });
  const muted = (text) => h('p', { class: 'muted', text });
  const dtf = (o, d) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(new Date(d + 'T12:00:00Z'));
  const shortDate = (d) => dtf({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }, d);
  const longDate = (d) => dtf({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, d);

  /* ---------- the faces ---------- */
  function el(tag, attrs) {
    const e = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach((k) => e.setAttribute(k, String(attrs[k])));
    return e;
  }
  function part(p) {
    if (p[0] === 'dot') return el('circle', { cx: p[1], cy: p[2], r: 4.2, fill: INK });
    if (p[0] === 'fill') return el('path', { d: p[1], fill: INK });
    if (p[0] === 'tear') return el('path', { d: p[1], fill: '#DDF1FF', stroke: INK, 'stroke-width': 2 });
    return el('path', { d: p[1], fill: 'none', stroke: INK, 'stroke-width': 4.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  }
  // mood: { color, face }. px: size in pixels.
  function face(mood, px) {
    const m = mood || { face: 'meh', color: '#9AA3B5' };
    const s = el('svg', { viewBox: '0 0 100 100', width: px, height: px, class: 'mood-face', 'aria-hidden': 'true', focusable: 'false' });
    s.appendChild(el('path', { d: BLOB, fill: m.color, stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }));
    (PARTS[m.face] || PARTS.meh).forEach((p) => s.appendChild(part(p)));
    return s;
  }

  // The row of faces to choose from. onPick(id).
  function picker(value, onPick) {
    return h('div', { class: 'mood-grid', role: 'group', 'aria-label': 'Mood' }, Moods.all().map((m) => h('button', {
      type: 'button', class: 'mood-btn' + (value === m.id ? ' on' : ''),
      'aria-pressed': value === m.id ? 'true' : 'false', 'aria-label': m.name,
      onClick: () => onPick(m.id)
    }, face(m, 56), h('span', { text: m.name }))));
  }

  function diaryInput(value, onInput) {
    const ta = h('textarea', {
      class: 'diary-input', rows: 6, maxlength: 3000, 'aria-label': 'Diary',
      placeholder: 'Write about your day, if you like. Only for you.'
    });
    ta.value = value || '';
    ta.addEventListener('input', () => onInput(ta.value));
    return ta;
  }

  /* ---------- one day: read, or edit ---------- */
  function openEdit(date) {
    const info = Moods.info(date);
    const st = { moodId: info.moodId, diary: info.diary };
    const pickBox = h('div');
    const draw = () => pickBox.replaceChildren(picker(st.moodId, (id) => { st.moodId = st.moodId === id ? '' : id; draw(); }));
    draw();
    const hasEntry = !!Moods.entry(date);

    const m = UI.modal({
      title: '📖 ' + shortDate(date),
      content: h('div', { class: 'stack' },
        label('How was the day?'), pickBox,
        label('Diary (optional)'), diaryInput(st.diary, (v) => { st.diary = v; })),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        hasEntry ? UI.button('🗑️ Clear day', {
          variant: 'danger',
          onClick: async () => {
            const ok = await UI.confirm({ title: 'Clear this day?', message: 'The mood and the diary for ' + shortDate(date) + ' are removed.', confirmText: 'Clear', danger: true });
            if (!ok) return;
            if (QX.report(Moods.setEntry(date, { moodId: '', diary: '' }), 'Cleared')) { m.close(); refresh(); }
          }
        }) : null,
        UI.button('Save', {
          variant: 'primary',
          onClick: () => { if (QX.report(Moods.setEntry(date, st), 'Saved')) { m.close(); refresh(); } }
        })
      ].filter(Boolean)
    });
  }

  function openDay(date) {
    const info = Moods.info(date);
    if (!info.moodId && !info.diary) { openEdit(date); return; }
    const mood = info.moodId ? Moods.byId(info.moodId) : null;
    const m = UI.modal({
      title: '📖 ' + longDate(date),
      content: h('div', { class: 'stack' },
        mood ? h('div', { class: 'mood-sum' }, face(mood, 72), h('p', { class: 'next-text', text: mood.name })) : null,
        info.legacy ? muted('From an older 1 to 5 rating.') : null,
        info.diary ? h('p', { class: 'diary-text', text: info.diary }) : muted('No diary for this day.')),
      actions: [
        UI.button('Close', { onClick: () => m.close() }),
        UI.button('✏️ Edit', { variant: 'primary', onClick: () => { m.close(); openEdit(date); } })
      ]
    });
  }

  /* ---------- the mood calendar (on Stats) ---------- */
  let calYm = null;
  window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/stats')) calYm = null; });

  function calendarCard() {
    const today = Store.todayKey();
    const nowYm = today.slice(0, 7);
    const ym = calYm && calYm < nowYm ? calYm : nowYm;
    const mo = Moods.month(ym);
    const navBtn = (text, aria, delta) => h('button', {
      type: 'button', class: 'btn month-btn', 'aria-label': aria,
      onClick: () => { calYm = Money.addMonths(ym, delta); refresh(); }
    }, text);
    const nav = h('div', { class: 'month-nav' }, navBtn('‹', 'Previous month', -1),
      h('div', { class: 'month-name', text: Money.monthLabel(ym) }),
      ym < nowYm ? navBtn('›', 'Next month', 1) : h('span', { class: 'month-gap' }));

    const head = h('div', { class: 'mood-cal mood-cal-head', 'aria-hidden': 'true' },
      ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l) => h('span', { text: l })));
    const cells = [];
    for (let i = 0; i < mo.lead; i++) cells.push(h('span', { class: 'mood-cell empty' }));
    mo.days.forEach((d) => {
      const future = d.date > today;
      const mood = d.moodId ? Moods.byId(d.moodId) : null;
      cells.push(h('button', {
        type: 'button',
        class: 'mood-cell' + (d.date === today ? ' today' : '') + (future ? ' future' : ''),
        disabled: future ? true : null,
        'aria-label': shortDate(d.date) + ': ' + (mood ? mood.name : 'no mood') + (d.diary ? ', has a diary entry' : ''),
        onClick: () => openDay(d.date)
      },
        mood ? face(mood, 34) : h('span', { class: 'mood-dot' }),
        h('span', { class: 'mood-num', text: String(d.n) }),
        d.diary ? h('span', { class: 'mood-diary', 'aria-hidden': 'true', text: '✎' }) : null));
    });

    const max = mo.counts.length ? mo.counts[0].count : 1;
    const bars = mo.counts.map((c) => h('div', { class: 'mood-bar-row' },
      face(c.mood, 28),
      h('span', { class: 'mood-bar-name', text: c.mood.name }),
      h('div', { class: 'mood-bar' }, h('span', { style: 'width:' + Math.round((c.count / max) * 100) + '%;background:' + c.mood.color })),
      h('span', { class: 'mood-bar-n', text: String(c.count) })));

    return UI.card({ title: 'Mood calendar', icon: '🙂' },
      nav, gap(8), head, h('div', { class: 'mood-cal' }, cells), gap(8),
      mo.moodDays
        ? h('div', {}, bars, muted(mo.moodDays + (mo.moodDays === 1 ? ' day' : ' days') + ' with a mood, ' + mo.diaryDays + ' with a diary entry.'))
        : muted('No moods this month yet. Do an evening check-in, or tap a day to add one.'),
      muted('Tap a day to read or edit it. A ✎ means there is a diary entry.'),
      UI.button('🎨 Moods and diary', { block: true, onClick: () => { location.hash = '#/moods'; } }));
  }

  /* ---------- add / edit a mood ---------- */
  function openMoodForm(mood) {
    const st = { name: mood ? mood.name : '', color: mood ? mood.color : Moods.COLORS[0], face: mood ? mood.face : 'smile' };
    const previewBox = h('div', { class: 'mood-preview' });
    const facesBox = h('div', { class: 'mood-grid' });
    const swatchBox = h('div', { class: 'mood-swatches' });
    const name = h('input', { type: 'text', maxlength: 16, placeholder: 'e.g. Excited', 'aria-label': 'Mood name' });
    name.value = st.name;
    name.addEventListener('input', () => { st.name = name.value; });
    const custom = h('input', { type: 'color', 'aria-label': 'Pick any colour', class: 'mood-colorinput' });
    custom.value = /^#[0-9a-fA-F]{6}$/.test(st.color) ? st.color.toLowerCase() : '#ffd23f';
    custom.addEventListener('input', () => { st.color = custom.value.toUpperCase(); drawAll(); });

    function drawAll() {
      previewBox.replaceChildren(face({ color: st.color, face: st.face }, 96));
      facesBox.replaceChildren(...Moods.FACES.map(([id, text]) => h('button', {
        type: 'button', class: 'mood-btn' + (st.face === id ? ' on' : ''),
        'aria-pressed': st.face === id ? 'true' : 'false', 'aria-label': text,
        onClick: () => { st.face = id; drawAll(); }
      }, face({ color: st.color, face: id }, 44), h('span', { text }))));
      swatchBox.replaceChildren(...Moods.COLORS.map((c) => h('button', {
        type: 'button', class: 'mood-swatch' + (st.color.toUpperCase() === c ? ' on' : ''), style: 'background:' + c,
        'aria-label': 'Colour ' + c, 'aria-pressed': st.color.toUpperCase() === c ? 'true' : 'false',
        onClick: () => { st.color = c; custom.value = c.toLowerCase(); drawAll(); }
      })));
    }
    drawAll();

    const extra = mood ? [UI.button('🗑️ Delete this mood', {
      variant: 'danger', block: true,
      onClick: async () => {
        const ok = await UI.confirm({
          title: 'Delete "' + mood.name + '"?',
          message: 'Days that used it keep their diary but show a grey "Removed mood" face.',
          confirmText: 'Delete', danger: true
        });
        if (!ok) return;
        if (QX.report(Moods.remove(mood.id), 'Deleted')) { m.close(); refresh(); }
      }
    })] : [];

    const m = UI.modal({
      title: mood ? 'Edit mood' : 'New mood',
      content: h('div', { class: 'stack' },
        previewBox, label('Name'), name,
        label('Face'), facesBox,
        label('Colour'), swatchBox,
        h('div', { class: 'mood-pickrow' }, h('span', { class: 'muted', text: 'Or any colour:' }), custom),
        ...extra),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        UI.button(mood ? 'Save' : 'Add mood', {
          variant: 'primary',
          onClick: () => {
            const res = mood ? Moods.update(mood.id, st) : Moods.add(st);
            if (QX.report(res, mood ? 'Saved' : 'Mood added')) { m.close(); refresh(); }
          }
        })
      ]
    });
  }

  /* ---------- More > Moods and diary ---------- */
  function render(root) {
    const list = Moods.all();
    root.append(
      QX.backLink('#/more', '‹ More'),
      UI.pageHeader('Moods and diary', 'Your faces and your words'),
      UI.button('➕ New mood', { variant: 'primary', block: true, onClick: () => openMoodForm(null) }), gap(8),
      UI.button('📅 Open the mood calendar', { block: true, onClick: () => { location.hash = '#/stats'; } }), gap(),
      UI.card({ title: 'Your moods', icon: '🙂' }, h('div', {}, list.map((x) => h('div', { class: 'task-row' },
        h('button', { type: 'button', class: 'task-main', onClick: () => openMoodForm(x) },
          h('span', { class: 'mood-row-main' }, face(x, 40), h('span', { class: 'task-title', text: x.name }))))))),
      muted('Tap a mood to change its name, face or colour. Up to ' + Moods.MAX + ' moods.'), gap());

    const recent = Moods.recentDiary(10);
    root.append(UI.card({ title: 'Recent diary', icon: '📖' },
      recent.length
        ? h('div', {}, recent.map((r) => {
          const mood = r.moodId ? Moods.byId(r.moodId) : null;
          const text = String(r.diary).replace(/\s+/g, ' ');
          return h('div', { class: 'task-row' },
            h('button', { type: 'button', class: 'task-main', onClick: () => openDay(r.date) },
              h('span', { class: 'mood-row-main' }, mood ? face(mood, 36) : null,
                h('span', {},
                  h('span', { class: 'task-title', text: shortDate(r.date) }),
                  h('span', { class: 'task-sub muted', text: text.length > 70 ? text.slice(0, 69) + '…' : text })))));
        }))
        : muted('No diary entries yet. Write one at the end of your evening check-in, or tap a day on the calendar.')));
  }

  return { face, picker, diaryInput, openDay, openEdit, calendarCard, render };
})();
