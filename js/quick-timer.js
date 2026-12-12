/* LifeOS quick-timer.js: simple countdown pop-up (replaced by the Focus timer in U3).
   It counts down to an END time, so it stays correct when the phone sleeps. */
window.QuickTimer = (() => {
  'use strict';
  const { h } = UI;

  // o: { title, minutes, onDone (optional) }
  function start(o) {
    const minutes = o.minutes || 10;
    const endAt = Date.now() + minutes * 60000;
    const big = h('div', { class: 'big-time', role: 'timer', text: minutes + ':00' });
    let timer = null;
    let finished = false;

    const m = UI.modal({
      title: '⏱️ ' + minutes + ' minutes',
      content: h('div', { class: 'stack' }, h('p', { class: 'muted', text: o.title }), big),
      onClose: () => clearInterval(timer),
      actions: [UI.button('Stop', { onClick: () => m.close() })]
    });

    timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      big.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
      if (left <= 0 && !finished) { finished = true; m.close(); timeUp(o); }
    }, 500);
  }

  function timeUp(o) {
    const m = UI.modal({
      title: '🎉 Time is up. Keep going?',
      content: h('p', { class: 'muted', text: 'You started, and that is the hardest part.' }),
      actions: [
        UI.button('Stop for now', { onClick: () => m.close() }),
        o.onDone ? UI.button('✅ Done', { onClick: () => { m.close(); o.onDone(); } }) : null,
        UI.button('⏱️ 5 more minutes', { variant: 'primary', onClick: () => { m.close(); start({ ...o, minutes: 5 }); } })
      ].filter(Boolean)
    });
  }

  return { start };
})();