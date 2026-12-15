/* LifeOS money-pick.js: amount (tap chips or type) and date (Today / Yesterday / Pick) controls. */
window.MoneyPick = (() => {
  'use strict';
  const { h } = UI;

  // o: { value, chips: [numbers], aria }. get() returns the number.
  function amount(o) {
    let n = Number(o.value) || 0;
    const input = h('input', {
      type: 'number', inputmode: 'decimal', min: 0, step: 'any', class: 'amount-input',
      'aria-label': o.aria || 'Amount in baht', placeholder: '0'
    });
    if (n) input.value = String(n);
    input.addEventListener('input', () => { n = Number(input.value) || 0; });
    const add = (x) => { n = Math.round((n + x) * 100) / 100; input.value = String(n); };
    const chips = h('div', { class: 'btn-group' },
      (o.chips || [10, 20, 50, 100, 500, 1000]).map((x) => UI.chip('+' + x, { onClick: () => add(x) })),
      UI.chip('↩️ Clear', { onClick: () => { n = 0; input.value = ''; } }));
    return {
      el: h('div', { class: 'stack' }, input, chips), get: () => n, focus: () => input.focus(),
      set: (x) => { n = Math.round((Number(x) || 0) * 100) / 100; input.value = n ? String(n) : ''; }
    };
  }

  // o: { value }. get() returns "YYYY-MM-DD" (never in the future).
  function date(o) {
    const today = Store.todayKey();
    const yesterday = Quests.addDays(today, -1);
    let d = (o && o.value) || today;
    let pick = d !== today && d !== yesterday;
    const wrap = h('div', { class: 'stack' });
    const input = h('input', { type: 'date', max: today, 'aria-label': 'Pick a date' });
    input.addEventListener('change', () => { d = input.value || today; });

    function draw() {
      input.value = d;
      const chips = h('div', { class: 'btn-group' },
        UI.chip('📅 Today', { active: !pick && d === today, onClick: () => { d = today; pick = false; draw(); } }),
        UI.chip('🌅 Yesterday', { active: !pick && d === yesterday, onClick: () => { d = yesterday; pick = false; draw(); } }),
        UI.chip('🔎 Pick date', { active: pick, onClick: () => { pick = true; draw(); } }));
      wrap.replaceChildren(...[chips, pick ? input : null].filter(Boolean));
    }
    draw();
    return { el: wrap, get: () => d };
  }

  return { amount, date };
})();