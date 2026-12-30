/* LifeOS habits-edit-ui.js: More > Habits. Add, rename, hide, delete and reorder your habits. */
window.HabitsEditUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const block = (text, ...kids) => h('div', {}, h('div', { class: 'form-label', text }), kids);
  const EMOJIS = ['💪', '📖', '🥗', '🎯', '🏃', '🧘', '💧', '😴', '🧹', '📝', '🎸', '🌿', '🦷', '☀️', '🧠', '⭐'];

  // habit: one to edit, or null for a new one.
  function openForm(habit) {
    const st = { emoji: habit ? habit.emoji : '⭐', label: habit ? habit.label : '' };
    const input = h('input', { type: 'text', maxlength: 20, placeholder: 'e.g. Stretch', 'aria-label': 'Habit name' });
    input.value = st.label;
    input.addEventListener('input', () => { st.label = input.value; });
    const chips = h('div', { class: 'btn-group' });
    function drawChips() {
      chips.replaceChildren(...[...new Set([st.emoji, ...EMOJIS])].map((e) => UI.chip(e, {
        active: st.emoji === e, onClick: () => { st.emoji = e; drawChips(); }
      })));
    }
    drawChips();

    const extra = habit ? [
      UI.button(habit.hidden ? '👁️ Show on Today again' : '🙈 Hide from Today (keeps history)', {
        block: true,
        onClick: () => { if (QX.report(Habits.setHidden(habit.id, !habit.hidden), habit.hidden ? 'Shown again' : 'Hidden')) { m.close(); refresh(); } }
      }),
      UI.button('🗑️ Delete this habit', {
        variant: 'danger', block: true,
        onClick: async () => {
          const ok = await UI.confirm({
            title: 'Delete "' + habit.label + '"?',
            message: 'It leaves your list. If you only want it off Today for now, use Hide instead.',
            confirmText: 'Delete', danger: true
          });
          if (!ok) return;
          if (QX.report(Habits.remove(habit.id), 'Deleted')) { m.close(); refresh(); }
        }
      })
    ] : [];

    const m = UI.modal({
      title: habit ? 'Edit habit' : 'New habit',
      content: h('div', { class: 'stack' }, block('Pick an emoji', chips), block('Name', input), ...extra),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        UI.button(habit ? 'Save' : 'Add habit', {
          variant: 'primary',
          onClick: () => {
            const res = habit ? Habits.update(habit.id, { emoji: st.emoji, label: st.label }) : Habits.add(st.emoji, st.label);
            if (QX.report(res, habit ? 'Saved' : 'Habit added')) { m.close(); refresh(); }
          }
        })
      ]
    });
  }

  function row(x, i, n) {
    const mv = (label, delta, off) => h('button', {
      type: 'button', class: 'btn btn-sm', 'aria-label': label + ' ' + x.label, disabled: off ? true : null,
      onClick: () => { if (QX.report(Habits.move(x.id, delta))) refresh(); }
    }, delta < 0 ? '▲' : '▼');
    return h('div', { class: 'task-row' },
      h('button', { type: 'button', class: 'task-main', onClick: () => openForm(x) },
        h('span', { class: 'task-title' + (x.hidden ? ' ms-done' : ''), text: x.emoji + ' ' + x.label }),
        h('span', { class: 'task-sub muted', text: x.hidden ? 'Hidden. History is kept.' : 'Shown on Today' })),
      mv('Move up', -1, i === 0), mv('Move down', 1, i === n - 1));
  }

  function render(root) {
    const all = Habits.all();
    root.append(
      QX.backLink('#/more', '‹ More'),
      UI.pageHeader('Habits', 'Your list for Today'),
      UI.button('➕ New habit', { variant: 'primary', block: true, onClick: () => openForm(null) }), gap());

    if (!all.length) {
      root.append(UI.card({}, UI.emptyState({
        mark: '✅', title: 'No habits yet', message: 'Add one small habit to start.',
        actionLabel: '➕ New habit', onAction: () => openForm(null)
      })));
      return;
    }
    root.append(
      UI.card({ title: 'Your habits', icon: '✅' }, h('div', {}, all.map((x, i) => row(x, i, all.length)))),
      h('p', { class: 'muted', style: 'margin-top:8px', text: 'Tap a habit to rename it, hide it or delete it. Hidden habits keep their history. Up to ' + Habits.MAX + ' habits.' }));
  }

  return { render };
})();
