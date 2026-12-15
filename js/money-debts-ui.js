/* LifeOS money-debts-ui.js: Money > Debts (screen, add / edit form, payments). */
window.MoneyDebtsUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const block = (text, ...kids) => h('div', {}, h('div', { class: 'form-label', text }), kids);
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const DIRS = MoneyDebts.DIRS;

  function dueBadge(d) {
    const i = MoneyDebts.dueInfo(d);
    if (i.state === 'none') return null;
    if (i.state === 'late') return h('span', { class: 'badge warn', text: '🕰️ Past ' + QX.fmtDay(d.due) });
    if (i.state === 'soon') return h('span', { class: 'badge', text: i.days === 0 ? '⏳ Due today' : '⏳ Due in ' + plural(i.days, 'day') });
    return h('span', { class: 'badge', text: '📅 ' + QX.fmtDay(d.due) });
  }

  /* ---------- add / edit ---------- */
  function openForm(record) {
    const r = record || null;
    const last = Store.settings().lastDebtDir;
    const st = { dir: r ? r.dir : (last === 'owe' ? 'owe' : 'owed'), note: r && r.note ? r.note : '', noteOpen: !!(r && r.note) };

    const who = Pick.chips({
      items: MoneyDebts.people(), value: r ? r.person : '', ownOpen: true, aria: 'Person',
      own: { label: '✍️ Type a name', placeholder: 'e.g. Mai' }
    });
    const amt = MoneyPick.amount({ value: r ? r.amount : 0, chips: [100, 500, 1000, 5000], aria: 'Amount in baht' });
    const date = MoneyPick.date({ value: r ? r.date : '' });
    const due = Pick.chips({
      items: Pick.dateItems([7, 14, 30, 90], true), value: r ? (r.due || 'none') : 'none', aria: 'Pay back by',
      own: { label: '🔎 Pick date', type: 'date' }
    });
    const noteInput = h('input', { type: 'text', maxlength: 80, placeholder: 'e.g. Lunch, concert ticket', 'aria-label': 'Note' });
    noteInput.value = st.note;
    noteInput.addEventListener('input', () => { st.note = noteInput.value; });

    const dyn = h('div', { class: 'stack' });
    function draw() {
      dyn.replaceChildren(
        block('Who owes whom?', h('div', { class: 'btn-group' }, Object.entries(DIRS).map(([id, x]) => UI.chip(x.emoji + ' ' + x.label, {
          active: st.dir === id, onClick: () => { st.dir = id; draw(); }
        })))),
        st.noteOpen
          ? block('Note', noteInput)
          : UI.chip('✍️ Add a note (optional)', { onClick: () => { st.noteOpen = true; draw(); setTimeout(() => noteInput.focus(), 30); } }));
    }

    function save() {
      const data = { dir: st.dir, person: who.get(), amount: amt.get(), date: date.get(), due: due.get(), note: st.note };
      const res = r ? MoneyDebts.update(r.id, data) : MoneyDebts.add(data);
      if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
      Store.saveSettings({ lastDebtDir: st.dir });
      m.close();
      UI.toast(r ? 'Saved' : '🤝 Saved', { tone: 'success' });
      refresh();
    }

    draw();
    const m = UI.modal({
      title: r ? 'Edit' : 'New debt',
      content: h('div', { class: 'stack' },
        dyn,
        block('With whom?', who.el),
        block('How much? (baht)', amt.el),
        block('When did it happen?', date.el),
        block('Pay back by (optional)', due.el)),
      actions: [UI.button('Cancel', { onClick: () => m.close() }), UI.button(r ? 'Save' : 'Add', { variant: 'primary', onClick: save })]
    });
  }

  /* ---------- a payment ---------- */
  function openPayment(d) {
    const owe = d.dir === 'owe';
    const amt = MoneyPick.amount({ value: 0, chips: [100, 500, 1000], aria: 'Amount paid in baht' });
    const date = MoneyPick.date({});
    const m = UI.modal({
      title: owe ? '💸 I paid some back' : '💸 They paid me some',
      content: h('div', { class: 'stack' },
        h('p', { class: 'muted', text: d.person + ': ' + Money.fmt(MoneyDebts.left(d)) + ' left. For the full amount, use "Settled in full" instead.' }),
        block('How much? (baht)', amt.el),
        block('When?', date.el)),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        UI.button('Save', {
          variant: 'primary',
          onClick: () => {
            const res = MoneyDebts.addPayment(d.id, amt.get(), date.get());
            if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
            m.close();
            const nd = MoneyDebts.get(d.id);
            if (nd && MoneyDebts.isSettled(nd)) UI.celebrate('All settled'); else UI.toast('Saved', { tone: 'success' });
            refresh();
          }
        })
      ]
    });
  }

  /* ---------- tap a debt ---------- */
  async function copyReminder(d) {
    const text = 'Hi ' + d.person + ', a friendly reminder about the ' + Money.fmt(MoneyDebts.left(d)) + ' from ' + QX.fmtDay(d.date)
      + (d.due ? ' (pay-back date ' + QX.fmtDay(d.due) + ')' : '') + '. No rush, whenever you can. Thank you! 🙂';
    try {
      await navigator.clipboard.writeText(text);
      UI.toast('📋 Copied. Paste it into your chat.', { tone: 'success' });
    } catch (e) {
      UI.toast('Could not copy on this device.', { tone: 'danger' });
    }
  }

  async function remove(d) {
    const ok = await UI.confirm({ title: 'Delete this entry?', message: d.person + ', ' + Money.fmt(d.amount), confirmText: 'Delete', danger: true });
    if (!ok) return;
    if (MoneyDebts.remove(d.id)) { UI.toast('Deleted'); refresh(); }
  }

  function openDebt(id) {
    const d = MoneyDebts.get(id);
    if (!d) return;
    const owe = d.dir === 'owe';
    const left = MoneyDebts.left(d);
    const paid = MoneyDebts.paid(d);
    const settled = MoneyDebts.isSettled(d);
    const act = (label, variant, fn) => UI.button(label, { variant, block: true, onClick: () => { m.close(); fn(); } });
    const pays = MoneyDebts.payments(d).slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 5);
    const done = (res, text) => { if (QX.report(res, text)) refresh(); };

    const m = UI.modal({
      title: DIRS[d.dir].emoji + ' ' + d.person,
      content: h('div', { class: 'stack' },
        h('div', { class: 'badges' },
          h('span', { class: 'badge', text: DIRS[d.dir].title }),
          settled ? h('span', { class: 'badge ok', text: '✅ Settled' }) : h('span', { class: 'badge', text: Money.fmt(left) + ' left' }),
          settled ? null : dueBadge(d)),
        h('p', { class: 'next-text', text: Money.fmt(d.amount) + (d.note ? '  |  ' + d.note : '') }),
        h('p', { class: 'muted', text: 'From ' + QX.fmtDay(d.date) + (paid > 0 ? '  |  paid ' + Money.fmt(paid) : '') }),
        UI.progressBar(d.amount ? paid / d.amount : 0),
        pays.length
          ? h('div', {}, h('div', { class: 'form-label', text: 'Payments' }), pays.map((p) => h('div', { class: 'cat-head' },
              h('span', { text: QX.fmtDay(p.date) }), h('span', { text: Money.fmt(p.amount) }))))
          : null,
        settled ? null : act('💸 ' + (owe ? 'I paid some back' : 'They paid me some'), 'primary', () => openPayment(d)),
        settled ? null : act('✅ Settled in full: ' + Money.fmt(left), '', () => {
          const res = MoneyDebts.settle(d.id);
          if (res.ok) { UI.celebrate('All settled'); refresh(); } else UI.toast(res.error, { tone: 'danger' });
        }),
        !settled && !owe ? act('📋 Copy a friendly reminder', '', () => copyReminder(d)) : null,
        pays.length ? act('↩️ Undo last payment', '', () => done(MoneyDebts.undoPayment(d.id), 'Undone')) : null,
        act('✏️ Edit', '', () => openForm(d)),
        act('🗑️ Delete', 'danger', () => remove(d))),
      actions: [UI.button('Close', { onClick: () => m.close() })]
    });
  }

  /* ---------- screen ---------- */
  function stat(text, label) {
    return h('div', { class: 'stat' }, h('div', { class: 'stat-n sm', text }), h('div', { class: 'muted', text: label }));
  }

  function row(d) {
    const paid = MoneyDebts.paid(d);
    const sub = [d.note, paid > 0 ? 'Paid ' + Money.fmt(paid) + ' of ' + Money.fmt(d.amount) : ''].filter(Boolean).join('  |  ');
    return h('div', { class: 'task-row' },
      h('button', { type: 'button', class: 'task-main', onClick: () => openDebt(d.id) },
        h('span', { class: 'task-title', text: d.person }),
        sub ? h('span', { class: 'task-sub muted', text: sub }) : null),
      h('div', { style: 'text-align:right' }, h('div', { class: 'money-amt', text: Money.fmt(MoneyDebts.left(d)) }), dueBadge(d)));
  }

  function listCard(dir) {
    const list = MoneyDebts.open(dir);
    return UI.card({ title: DIRS[dir].title, icon: DIRS[dir].emoji },
      list.length ? h('div', {}, list.map(row)) : h('p', { class: 'muted', text: 'Nothing here. 🌿' }));
  }

  function summaryCard() {
    const t = MoneyDebts.totals();
    const net = Math.round((t.owed - t.owe) * 100) / 100;
    return UI.card({ title: 'Overview', icon: '🤝' },
      h('div', { class: 'stat-row' },
        stat(Money.fmt(t.owe), '🙇 I owe'),
        stat(Money.fmt(t.owed), '🤝 owed to me'),
        stat(Money.fmt(Math.abs(net)), net > 0 ? '🌿 net in my favour' : net < 0 ? '🌦️ net I owe' : '⚖️ all even')),
      h('p', { class: 'muted', style: 'margin-top:8px', text: 'Debts are tracked here only. They do not change your spending or Safe to Spend.' }));
  }

  function closedCard() {
    const list = MoneyDebts.closed().slice(0, 8);
    if (!list.length) return null;
    return UI.card({ title: 'Settled', icon: '✅' }, h('div', {}, list.map((d) => h('div', { class: 'task-row' },
      h('button', { type: 'button', class: 'task-main', onClick: () => openDebt(d.id) },
        h('span', { class: 'task-title ms-done', text: DIRS[d.dir].emoji + ' ' + d.person }),
        h('span', { class: 'task-sub muted', text: DIRS[d.dir].title })),
      h('span', { class: 'money-amt', text: Money.fmt(d.amount) })))));
  }

  function render(root) {
    root.append(
      UI.pageHeader('Debts', 'Money between you and other people'), MoneyPlanUI.nav('debts'), gap(),
      UI.button('➕ Add', { variant: 'primary', block: true, onClick: () => openForm() }), gap());

    if (!MoneyDebts.all().length) {
      root.append(UI.card({}, UI.emptyState({
        mark: '🤝', title: 'No debts yet',
        message: 'Keep track of money you borrowed or lent, so nobody has to remember.',
        actionLabel: '➕ Add', onAction: () => openForm()
      })));
      return;
    }

    root.append(summaryCard(), gap(), listCard('owe'), gap(), listCard('owed'));
    const c = closedCard();
    if (c) root.append(gap(), c);
  }

  return { render };
})();