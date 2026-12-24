/* LifeOS add-menu.js: the menu behind the + button. It only opens forms that already exist. */
window.AddMenu = (() => {
  'use strict';
  const { h } = UI;
  const go = (hash) => { location.hash = hash; };

  function quickFood(n) {
    if (Eat.add({ kcal: n })) {
      UI.toast('Added ' + Eat.fmt(n) + ' kcal', { tone: 'success' });
      LifeOSApp.refresh();
    } else {
      UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger' });
    }
  }

  function openFood() {
    const m = UI.modal({
      title: 'Log food',
      content: h('div', { class: 'stack' },
        h('p', { class: 'muted', text: 'Quick add calories here. Open Eat for protein, fat, carbs and saved meals.' }),
        h('div', { class: 'eat-quick' }, [100, 250, 500].map((n) =>
          h('button', { type: 'button', class: 'chip', onClick: () => { m.close(); quickFood(n); } }, '+' + n)))),
      actions: [
        UI.button('Close', { onClick: () => m.close() }),
        UI.button('Open Eat', { variant: 'primary', onClick: () => { m.close(); go('#/eat'); } })
      ]
    });
  }

  function open() {
    let m = null;
    // Closes the menu first, then runs the action.
    const item = (label, fn) => UI.button(label, { block: true, onClick: () => { m.close(); fn(); } });
    const kids = [
      item('✅ Add a task', () => TasksUI.openAdd()),
      item('🍚 Log food', openFood),
      item('⚖️ Log weight', () => BodyUI.openForm(null)),
      item('💸 Add expense', () => MoneyForm.open({ onDone: () => LifeOSApp.refresh() })),
      item('🧾 Split a bill', () => MoneySplitUI.open())
    ];
    if (!Wake.forDate(Wake.today())) kids.unshift(item("☀️ I'm up", () => WakeUI.imUp()));
    m = UI.modal({
      title: 'Add',
      content: h('div', { class: 'stack' }, kids),
      actions: [UI.button('Close', { onClick: () => m.close() })]
    });
  }

  return { open };
})();
