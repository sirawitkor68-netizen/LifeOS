/* LifeOS money-form.js: add / edit an expense. Tap the amount chips, tap a category. */
window.MoneyForm = (() => {
  'use strict';
  const { h } = UI;

  const ADD = [10, 20, 50, 100, 500, 1000];
  const block = (text, ...kids) => h('div', {}, h('div', { class: 'form-label', text }), kids);

  // o: { record (to edit), onDone() }
  function open(o) {
    const opts = o || {};
    const r = opts.record || null;
    if (r && r.splitId && window.MoneySplitUI) { MoneySplitUI.openSplit(r.splitId); return; }
    const today = Store.todayKey();
    const yesterday = Quests.addDays(today, -1);
    const list = Money.cats();
    const last = Store.settings().lastMoneyCat;

    const st = {
      amount: r ? r.amount : 0,
      cat: r ? Money.catOf(r.cat).id : (list.some((c) => c.id === last) ? last : list[0].id),
      date: r ? r.date : today,
      pick: !!r && r.date !== today && r.date !== yesterday,
      note: r && r.note ? r.note : '',
      acct: r ? (r.acct === 'card' ? 'card' : 'bank') : (Store.settings().lastMoneyAcct === 'card' ? 'card' : 'bank'),
      noteOpen: !!(r && r.note)
    };

    const amountInput = h('input', {
      type: 'number', inputmode: 'decimal', min: 0, step: 'any', class: 'amount-input',
      'aria-label': 'Amount in baht', placeholder: '0',
      onKeydown: (e) => { if (e.key === 'Enter') save(); }
    });
    if (st.amount) amountInput.value = String(st.amount);
    amountInput.addEventListener('input', () => { st.amount = Number(amountInput.value) || 0; });

    const addAmount = (n) => {
      st.amount = Math.round((st.amount + n) * 100) / 100;
      amountInput.value = String(st.amount);
    };
    const amountChips = h('div', { class: 'btn-group' },
      ADD.map((n) => UI.chip('+' + n, { onClick: () => addAmount(n) })),
      UI.chip('↩️ Clear', { onClick: () => { st.amount = 0; amountInput.value = ''; } }));

    const dateInput = h('input', { type: 'date', max: today, 'aria-label': 'Pick a date' });
    dateInput.addEventListener('change', () => { st.date = dateInput.value || today; });
    const noteInput = h('input', { type: 'text', maxlength: 80, placeholder: 'e.g. Lunch with friends', 'aria-label': 'Note' });
    noteInput.value = st.note;
    noteInput.addEventListener('input', () => { st.note = noteInput.value; });

    const dynamic = h('div', { class: 'stack' });
    function draw() {
      dateInput.value = st.date;
      const catChips = h('div', { class: 'btn-group' }, Money.cats().map((c) => UI.chip(c.emoji + ' ' + c.name, {
        active: st.cat === c.id, onClick: () => { st.cat = c.id; draw(); }
      })));
      const dateChips = h('div', { class: 'btn-group' },
        UI.chip('📅 Today', { active: !st.pick && st.date === today, onClick: () => { st.date = today; st.pick = false; draw(); } }),
        UI.chip('🌅 Yesterday', { active: !st.pick && st.date === yesterday, onClick: () => { st.date = yesterday; st.pick = false; draw(); } }),
        UI.chip('🔎 Pick date', { active: st.pick, onClick: () => { st.pick = true; draw(); } }));
      dynamic.replaceChildren(
        block('Paid with', h('div', { class: 'btn-group' }, [['bank', '🏦 Bank'], ['card', '💳 Card']].map(([id, label]) => UI.chip(label, { active: st.acct === id, onClick: () => { st.acct = id; draw(); } })))),
        block('What was it for?', catChips),
        block('When?', dateChips, st.pick ? dateInput : null),
        st.noteOpen
          ? block('Note', noteInput)
          : UI.chip('✍️ Add a note (optional)', { onClick: () => { st.noteOpen = true; draw(); setTimeout(() => noteInput.focus(), 30); } }));
    }

    function save() {
      const data = { amount: st.amount, cat: st.cat, date: st.date, note: st.note, acct: st.acct };
      const res = r ? Money.update(r.id, data) : Money.add(data);
      if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
      Store.saveSettings({ lastMoneyCat: st.cat, lastMoneyAcct: st.acct });
      m.close();
      UI.toast(r ? 'Saved' : '💸 Expense saved', { tone: 'success' });
      if (opts.onDone) opts.onDone();
    }

    async function remove() {
      const ok = await UI.confirm({
        title: 'Delete this expense?',
        message: Money.fmt(r.amount) + ' ' + Money.catOf(r.cat).name,
        confirmText: 'Delete', danger: true
      });
      if (!ok) return;
      if (Money.remove(r.id)) { m.close(); UI.toast('Deleted'); if (opts.onDone) opts.onDone(); }
    }

    draw();
    const m = UI.modal({
      title: r ? 'Edit expense' : 'New expense',
      content: h('div', { class: 'stack' }, block('How much? (baht)', amountInput, h('div', { style: 'height:10px' }), amountChips), dynamic),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        r ? UI.button('🗑️ Delete', { variant: 'danger', onClick: remove }) : null,
        UI.button(r ? 'Save' : 'Add expense', { variant: 'primary', onClick: save })
      ].filter(Boolean)
    });
  }

  return { open };
})();