/* LifeOS meds-ui.js: the Meds and vitamins banner on Today, and More > Meds and vitamins (edit the list). */
window.MedsUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const block = (text, ...kids) => h('div', {}, h('div', { class: 'form-label', text }), kids);

  /* ---------- Today banner ---------- */
  function flip(x) {
    const was = x.taken;
    if (!Meds.toggle(x.id, Meds.today())) {
      UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger' });
      return;
    }
    if (!was && Meds.leftToday().length === 0) UI.toast('All taken today 🌿', { tone: 'success' });
    refresh();
  }

  function row(x) {
    const slot = Meds.slotOf(x.slot);
    return h('div', { class: 'med-row' },
      h('div', { class: 'med-icon', 'aria-hidden': 'true', text: slot.icon }),
      h('div', { class: 'med-main' },
        h('div', { class: 'med-when muted', text: slot.label + (x.time ? ' • ' + x.time : '') }),
        h('div', { class: 'med-name' + (x.taken ? ' done' : ''), text: x.name }),
        x.dose ? h('div', { class: 'med-dose muted', text: x.dose }) : null),
      h('button', {
        type: 'button', class: 'btn med-btn' + (x.taken ? ' on' : ''),
        'aria-pressed': x.taken ? 'true' : 'false',
        'aria-label': (x.taken ? 'Undo taken: ' : 'Mark taken: ') + x.name,
        onClick: () => flip(x)
      }, x.taken ? '✓ Taken' : 'Taken'));
  }

  function todayCard() {
    if (!Meds.all().length) {
      return UI.card({ title: 'Meds and vitamins', icon: '💊' },
        h('p', { class: 'muted', text: 'Add your medicines and vitamins once, then just tick them each day.' }),
        gap(8),
        UI.button('➕ Set up my list', { onClick: () => { location.hash = '#/meds'; } }));
    }
    const list = Meds.todayList();
    if (!list.length) return null;   // you have a list, but nothing is scheduled today
    const left = list.filter((x) => !x.taken).length;
    return UI.card({ title: 'Meds and vitamins', icon: '💊' },
      h('p', { class: 'muted', text: left ? left + ' left today' : '🌿 All taken today' }),
      h('div', {}, list.map(row)),
      gap(8),
      UI.button('✏️ Edit list', { variant: 'ghost', onClick: () => { location.hash = '#/meds'; } }));
  }

  /* ---------- add / edit ---------- */
  // item: one to edit, or null for a new one.
  function openForm(item) {
    const it = item || null;
    const st = {
      name: it ? it.name : '', dose: it ? it.dose : '', slot: it ? it.slot : 'morning',
      days: it ? it.days.slice() : Meds.ORDER.slice()
    };
    const name = h('input', { type: 'text', maxlength: 30, placeholder: 'e.g. Vitamin C', 'aria-label': 'Name' });
    name.value = st.name;
    name.addEventListener('input', () => { st.name = name.value; });
    const dose = h('input', { type: 'text', maxlength: 20, placeholder: 'e.g. 1 tablet', 'aria-label': 'Dose' });
    dose.value = st.dose;
    dose.addEventListener('input', () => { st.dose = dose.value; });
    const time = h('input', { type: 'time', 'aria-label': 'Time (optional)' });
    time.value = it ? it.time : '';

    const slotBox = h('div', { class: 'btn-group' });
    const dayBox = h('div', { class: 'btn-group' });
    function draw() {
      slotBox.replaceChildren(...Meds.SLOTS.map((s) => UI.chip(s.icon + ' ' + s.label, {
        active: st.slot === s.id, onClick: () => { st.slot = s.id; draw(); }
      })));
      const every = st.days.length === 7;
      dayBox.replaceChildren(
        UI.chip('📅 Every day', { active: every, onClick: () => { st.days = Meds.ORDER.slice(); draw(); } }),
        ...Meds.ORDER.map((n) => UI.chip(Meds.NAMES[n], {
          active: !every && st.days.includes(n),
          onClick: () => {
            // from "every day", tapping one day starts a fresh pick
            if (every) st.days = [n];
            else st.days = st.days.includes(n) ? st.days.filter((x) => x !== n) : [...st.days, n];
            draw();
          }
        })));
    }
    draw();

    const extra = it ? [UI.button('🗑️ Delete', {
      variant: 'danger', block: true,
      onClick: async () => {
        const ok = await UI.confirm({
          title: 'Delete "' + it.name + '"?',
          message: 'It leaves your list and your Today banner, and its days no longer count in your stats.',
          confirmText: 'Delete', danger: true
        });
        if (!ok) return;
        if (QX.report(Meds.remove(it.id), 'Deleted')) { m.close(); refresh(); }
      }
    })] : [];

    const m = UI.modal({
      title: it ? 'Edit' : 'New medicine or vitamin',
      content: h('div', { class: 'stack' },
        block('Name', name),
        block('Dose (optional)', dose),
        block('Part of the day', slotBox),
        block('Time (optional)', time, h('p', { class: 'muted', text: 'Leave it empty to just use the part of the day.' })),
        block('Which days?', dayBox),
        ...extra),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        UI.button(it ? 'Save' : 'Add', {
          variant: 'primary',
          onClick: () => {
            const f = { name: st.name, dose: st.dose, slot: st.slot, time: time.value, days: st.days };
            const res = it ? Meds.update(it.id, f) : Meds.add(f);
            if (QX.report(res, it ? 'Saved' : 'Added')) { m.close(); refresh(); }
          }
        })
      ]
    });
  }

  /* ---------- More > Meds and vitamins ---------- */
  function listRow(x) {
    const slot = Meds.slotOf(x.slot);
    return h('div', { class: 'task-row' },
      h('button', { type: 'button', class: 'task-main', onClick: () => openForm(x) },
        h('span', { class: 'task-title', text: slot.icon + ' ' + x.name + (x.dose ? '  |  ' + x.dose : '') }),
        h('span', { class: 'task-sub muted', text: (x.time ? x.time + '  |  ' : '') + Meds.daysText(x.days) })));
  }

  function render(root) {
    const items = Meds.sortItems(Meds.all());
    root.append(
      QX.backLink('#/more', '‹ More'),
      UI.pageHeader('Meds and vitamins', 'Your list for Today'),
      UI.button('➕ New medicine or vitamin', { variant: 'primary', block: true, onClick: () => openForm(null) }), gap());

    if (!items.length) {
      root.append(UI.card({}, UI.emptyState({
        mark: '💊', title: 'Nothing on the list yet',
        message: 'Add each medicine or vitamin once, with its dose, time of day and days. Today then shows just what is due.',
        actionLabel: '➕ New medicine or vitamin', onAction: () => openForm(null)
      })));
      return;
    }

    const groups = Meds.SLOTS.map((s) => ({ s, list: items.filter((x) => x.slot === s.id) })).filter((g) => g.list.length);
    const kids = [];
    groups.forEach((g) => {
      kids.push(h('div', { class: 'day-head' }, h('span', { text: g.s.icon + ' ' + g.s.label }), h('span', { text: String(g.list.length) })));
      g.list.forEach((x) => kids.push(listRow(x)));
    });
    root.append(
      UI.card({ title: 'Your list', icon: '💊' }, h('div', {}, kids)),
      h('p', { class: 'muted', style: 'margin-top:8px', text: 'Tap one to change its name, dose, time or days. Up to ' + Meds.MAX + ' items. Ticking happens on Today.' }));
  }

  return { todayCard, render, openForm };
})();
