/* LifeOS money-debts-ui.js: Money > Debts. People list, one pop-up per person (balance + every transaction),
   add / edit form, payments. */
window.MoneyDebtsUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const block = (text, ...kids) => h('div', {}, h('div', { class: 'form-label', text }), kids);
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const fmt = Money.fmt;
  const DIRS = MoneyDebts.DIRS;
  const EV = { 'new:owed': '🤝 I lent', 'new:owe': '🙇 I borrowed', 'pay:owed': '💸 They paid me', 'pay:owe': '💸 I paid back' };
  const balText = (b) => (b > 0 ? 'they owe ' + fmt(b) : b < 0 ? 'I owe ' + fmt(-b) : 'even');
  const offCash = (id) => { const d = MoneyDebts.get(id); return !!d && d.cash === false; };
  const stat = (text, label) => h('div', { class: 'stat' }, h('div', { class: 'stat-n sm', text }), h('div', { class: 'muted', text: label }));

  function dueBadge(d) {
    const i = MoneyDebts.dueInfo(d);
    if (i.state === 'none') return null;
    if (i.state === 'late') return h('span', { class: 'badge warn', text: '🕰️ Past ' + QX.fmtDay(d.due) });
    if (i.state === 'soon') return h('span', { class: 'badge', text: i.days === 0 ? '⏳ Due today' : '⏳ Due in ' + plural(i.days, 'day') });
    return h('span', { class: 'badge', text: '📅 ' + QX.fmtDay(d.due) });
  }

  /* ---------- add / edit ---------- */
  // preset: { person, dir, after() } pre-fills a new debt.
  function openForm(record, preset) {
    const r = record || null;
    const pre = preset || {};
    const last = Store.settings().lastDebtDir;
    const st = { dir: r ? r.dir : (pre.dir || (last === 'owe' ? 'owe' : 'owed')), note: r && r.note ? r.note : '', noteOpen: !!(r && r.note), cash: r ? r.cash !== false : true };
    const cashBox = h('div', { class: 'stack' });
    function drawCash() {
      cashBox.replaceChildren(
        h('div', { class: 'btn-group' },
          UI.chip('💵 Cash moved', { active: st.cash, onClick: () => { st.cash = true; drawCash(); } }),
          UI.chip('🧾 On account', { active: !st.cash, onClick: () => { st.cash = false; drawCash(); } })),
        h('p', { class: 'muted', text: st.cash
          ? 'Real money changed hands, so your cash balance changes now: up if you borrowed, down if you lent.'
          : 'No cash moved yet. Your cash balance changes only when a payment is made.' }));
    }
    drawCash();

    const who = Pick.chips({
      items: MoneyDebts.people(), value: r ? r.person : (pre.person || ''), ownOpen: true, aria: 'Person',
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
      const data = { dir: st.dir, person: who.get(), amount: amt.get(), date: date.get(), due: due.get(), note: st.note, cash: st.cash };
      const res = r ? MoneyDebts.update(r.id, data) : MoneyDebts.add(data);
      if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
      Store.saveSettings({ lastDebtDir: st.dir });
      m.close();
      UI.toast(r ? 'Saved' : !st.cash ? '🧾 Saved on account. Your cash did not change.' : (st.dir === 'owe' ? '🙇 Saved. Your cash went up by ' : '🤝 Saved. Your cash went down by ') + fmt(data.amount), { tone: 'success', ms: 4000 });
      refresh();
      if (pre.after) pre.after();
    }

    draw();
    const m = UI.modal({
      title: r ? 'Edit' : 'New debt',
      content: h('div', { class: 'stack' },
        dyn,
        block('With whom?', who.el),
        block('How did it happen?', cashBox),
        block('How much? (baht)', amt.el),
        block('When did it happen?', date.el),
        block('Pay back by (optional)', due.el)),
      actions: [UI.button('Cancel', { onClick: () => m.close() }), UI.button(r ? 'Save' : 'Add', { variant: 'primary', onClick: save })]
    });
  }

  async function copyReminder(name, amount, due) {
    const text = 'Hi ' + name + ', a friendly reminder about the ' + fmt(amount) + ' still open between us'
      + (due ? ' (pay-back date ' + QX.fmtDay(due) + ')' : '') + '. No rush, whenever you can. Thank you! 🙂';
    try {
      await navigator.clipboard.writeText(text);
      UI.toast('📋 Copied. Paste it into your chat.', { tone: 'success' });
    } catch (e) {
      UI.toast('Could not copy on this device.', { tone: 'danger' });
    }
  }

  /* ---------- one entry (a single debt) ---------- */
  function openPayment(d) {
    const owe = d.dir === 'owe';
    const amt = MoneyPick.amount({ value: 0, chips: [100, 500, 1000], aria: 'Amount paid in baht' });
    const date = MoneyPick.date({});
    const m = UI.modal({
      title: owe ? '💸 I paid some back' : '💸 They paid me some',
      content: h('div', { class: 'stack' },
        h('p', { class: 'muted', text: d.person + ': ' + fmt(MoneyDebts.left(d)) + ' left.' }),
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
            if (nd && MoneyDebts.isSettled(nd)) UI.celebrate('All settled'); else UI.toast((owe ? '💸 Cash went down by ' : '💸 Cash went up by ') + fmt(amt.get()), { tone: 'success', ms: 4000 });
            refresh();
          }
        })
      ]
    });
  }

  async function removeDebt(d) {
    const ok = await UI.confirm({ title: 'Delete this entry?', message: d.person + ', ' + fmt(d.amount), confirmText: 'Delete', danger: true });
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
          settled ? h('span', { class: 'badge ok', text: '✅ Settled' }) : h('span', { class: 'badge', text: fmt(left) + ' left' }),
          settled ? null : dueBadge(d)),
        h('p', { class: 'next-text', text: fmt(d.amount) + (d.note ? '  |  ' + d.note : '') }),
        h('p', { class: 'muted', text: 'From ' + QX.fmtDay(d.date) + (paid > 0 ? '  |  paid ' + fmt(paid) : '') }),
        UI.progressBar(d.amount ? paid / d.amount : 0),
        pays.length
          ? h('div', {}, h('div', { class: 'form-label', text: 'Payments' }), pays.map((p) => h('div', { class: 'cat-head' },
              h('span', { text: QX.fmtDay(p.date) }), h('span', { text: fmt(p.amount) }))))
          : null,
        settled ? null : act('💸 ' + (owe ? 'I paid some back' : 'They paid me some'), 'primary', () => openPayment(d)),
        settled ? null : act('✅ Settled in full: ' + fmt(left), '', () => {
          const res = MoneyDebts.settle(d.id);
          if (res.ok) { UI.celebrate('All settled'); refresh(); } else UI.toast(res.error, { tone: 'danger' });
        }),
        !settled && !owe ? UI.button('📋 Copy a friendly reminder', { block: true, onClick: () => copyReminder(d.person, left, d.due) }) : null,
        pays.length ? act('↩️ Undo last payment', '', () => done(MoneyDebts.undoPayment(d.id), 'Undone')) : null,
        act('✏️ Edit', '', () => openForm(d)),
        act('🗑️ Delete', 'danger', () => removeDebt(d))),
      actions: [
        UI.button('👤 All with ' + d.person, { onClick: () => { m.close(); openPerson(d.person); } }),
        UI.button('Close', { onClick: () => m.close() })
      ]
    });
  }

  /* ---------- a payment with a person (any size, any direction) ---------- */
  function openPersonPayment(key) {
    const L = MoneyDebts.ledger(key);
    if (!L) return;
    const dirs = ['owed', 'owe'].filter((d) => L[d] > 0);
    if (!dirs.length) { UI.toast('Nothing is open with ' + L.name + '.'); openPerson(key); return; }
    let dir = dirs[0];
    const amt = MoneyPick.amount({ value: 0, chips: [100, 500, 1000], aria: 'Amount paid in baht' });
    const date = MoneyPick.date({});
    const dyn = h('div', { class: 'stack' });

    function draw() {
      dyn.replaceChildren(
        dirs.length > 1
          ? block('Who paid?', h('div', { class: 'btn-group' }, dirs.map((d) => UI.chip(d === 'owed' ? '💸 They paid me' : '💸 I paid them', {
              active: dir === d, onClick: () => { dir = d; draw(); }
            }))))
          : h('p', { class: 'muted', text: dir === 'owed' ? L.name + ' pays you back.' : 'You pay ' + L.name + ' back.' }),
        UI.chip('Everything: ' + fmt(L[dir]), { onClick: () => amt.set(L[dir]) }));
    }

    draw();
    const m = UI.modal({
      title: '💸 Payment with ' + L.name,
      content: h('div', { class: 'stack' },
        h('p', { class: 'muted', text: 'It is applied to the oldest open entries first.' }),
        dyn,
        block('How much? (baht)', amt.el),
        block('When?', date.el)),
      actions: [
        UI.button('Cancel', { onClick: () => { m.close(); openPerson(key); } }),
        UI.button('Save', {
          variant: 'primary',
          onClick: () => {
            const res = MoneyDebts.payPerson(key, dir, amt.get(), date.get());
            if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
            m.close();
            const p = MoneyDebts.person(key);
            if (p && !p.open) UI.celebrate('All settled'); else UI.toast((dir === 'owe' ? '💸 Cash went down by ' : '💸 Cash went up by ') + fmt(amt.get()), { tone: 'success', ms: 4000 });
            refresh();
            openPerson(key);
          }
        })
      ]
    });
  }

  async function settleUp(key) {
    const L = MoneyDebts.ledger(key);
    if (!L) return;
    const msg = L.net > 0 ? L.name + ' pays you ' + fmt(L.net) + '.'
      : L.net < 0 ? 'You pay ' + L.name + ' ' + fmt(-L.net) + '.' : 'Nothing changes hands: it evens out.';
    const ok = await UI.confirm({
      title: 'Settle up with ' + L.name + '?',
      message: msg + ' Every open entry is recorded as paid today.',
      confirmText: 'Settle up'
    });
    if (!ok) { openPerson(key); return; }
    const res = MoneyDebts.settlePerson(key);
    if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
    UI.celebrate('All settled');
    refresh();
    openPerson(key);
  }

  /* ---------- the person pop-up ---------- */
  function openPerson(key) {
    const L = MoneyDebts.ledger(key);
    if (!L) return;
    let showAll = false;
    const act = (label, variant, fn) => UI.button(label, { variant, block: true, onClick: () => { m.close(); fn(); } });

    const headline = !L.open ? '✅ All settled with ' + L.name
      : L.net > 0 ? L.name + ' owes you ' + fmt(L.net)
      : L.net < 0 ? 'You owe ' + L.name + ' ' + fmt(-L.net)
      : '🌿 You and ' + L.name + ' are even';

    const hist = h('div', {});
    function drawHist() {
      const list = showAll ? L.events : L.events.slice(0, 8);
      const kids = list.map((e) => h('div', { class: 'ledger-row' },
        h('div', { class: 'ledger-main' },
          h('div', { class: 'ledger-title', text: EV[e.type + ':' + e.dir] + (e.type === 'new' && offCash(e.debtId) ? '  🧾 on account' : '') }),
          h('div', { class: 'task-sub muted', text: QX.fmtDay(e.date) + (e.note ? '  |  ' + e.note : '') })),
        h('div', { class: 'ledger-amt' },
          h('div', { class: 'money-amt', text: fmt(e.amount) }),
          h('div', { class: 'task-sub muted', text: 'Account: ' + balText(e.balance) }))));
      if (L.events.length > 8) {
        kids.push(UI.chip(showAll ? '🔼 Show less' : '🔽 Show all (' + L.events.length + ')', { onClick: () => { showAll = !showAll; drawHist(); } }));
      }
      hist.replaceChildren(...kids);
    }
    drawHist();

    const entries = MoneyDebts.person(key).debts.slice()
      .sort((a, b) => (MoneyDebts.isSettled(a) - MoneyDebts.isSettled(b)) || String(b.date).localeCompare(String(a.date)))
      .slice(0, 15);

    const m = UI.modal({
      title: '👤 ' + L.name,
      content: h('div', { class: 'stack' },
        h('div', { class: 'balance-box' }, h('div', { class: 'balance-big', text: headline })),
        h('div', { class: 'stat-row' },
          stat(fmt(L.owed), '🤝 they owe me'),
          stat(fmt(L.owe), '🙇 I owe them'),
          stat(fmt(Math.abs(L.net)), L.net > 0 ? '⚖️ in my favour' : L.net < 0 ? '⚖️ I owe' : '⚖️ even')),
        L.open ? act('💸 Record a payment', 'primary', () => openPersonPayment(key)) : null,
        L.open ? act('✅ Settle up', '', () => settleUp(key)) : null,
        L.open && L.net > 0
          ? UI.button('📋 Copy a friendly reminder', { block: true, onClick: () => copyReminder(L.name, L.net, L.nextDue) })
          : null,
        act('➕ New debt with ' + L.name, '', () => openForm(null, { person: L.name, dir: L.net < 0 ? 'owe' : 'owed', after: () => openPerson(key) })),
        h('div', {}, h('div', { class: 'form-label', text: 'History' }), hist),
        h('div', {}, h('div', { class: 'form-label', text: 'Entries (tap to edit)' }), entries.map((d) => h('div', { class: 'task-row' },
          h('button', { type: 'button', class: 'task-main', onClick: () => { m.close(); openDebt(d.id); } },
            h('span', { class: 'task-title' + (MoneyDebts.isSettled(d) ? ' ms-done' : ''), text: DIRS[d.dir].emoji + ' ' + (d.note || DIRS[d.dir].title) }),
            h('span', { class: 'task-sub muted', text: QX.fmtDay(d.date) + '  |  ' + fmt(d.amount) })),
          h('span', { class: 'money-amt', text: MoneyDebts.isSettled(d) ? '✅' : fmt(MoneyDebts.left(d)) }))))),
      actions: [UI.button('Close', { variant: 'primary', onClick: () => m.close() })]
    });
  }

  /* ---------- screen ---------- */
  function summaryCard() {
    const t = MoneyDebts.totals();
    const net = Math.round((t.owed - t.owe) * 100) / 100;
    return UI.card({ title: 'Overview', icon: '🤝' },
      h('div', { class: 'stat-row' },
        stat(fmt(t.owe), '🙇 I owe'),
        stat(fmt(t.owed), '🤝 owed to me'),
        stat(fmt(Math.abs(net)), net > 0 ? '🌿 net in my favour' : net < 0 ? '🌦️ net I owe' : '⚖️ all even')),
      h('p', { class: 'muted', style: 'margin-top:8px', text: 'Debts that moved cash change your cash balance. Debts on account do not. They never count as spending. See 🏦 Wallet.' }));
  }

  function personRow(p) {
    const sub = [p.owed > 0 ? '🤝 owes me ' + fmt(p.owed) : '', p.owe > 0 ? '🙇 I owe ' + fmt(p.owe) : ''].filter(Boolean).join('  |  ');
    return h('div', { class: 'task-row' },
      h('button', { type: 'button', class: 'task-main', onClick: () => openPerson(p.key) },
        h('span', { class: 'task-title', text: '👤 ' + p.name }),
        h('span', { class: 'task-sub muted', text: sub })),
      h('div', { style: 'text-align:right' },
        h('div', { class: 'money-amt', text: p.net === 0 ? '⚖️ Even' : fmt(Math.abs(p.net)) }),
        h('div', { class: 'task-sub muted', text: p.net > 0 ? 'owes you' : p.net < 0 ? 'you owe' : '' }),
        dueBadge({ due: p.nextDue }),
        p.owed > 0 ? h('button', { type: 'button', class: 'btn btn-sm', onClick: () => MoneyHome.paidInFull(p) }, '✅ Paid in full') : null));
  }

  function render(root) {
    root.append(
      UI.pageHeader('Debts', 'Money between you and other people'), MoneyPlanUI.nav('debts'), gap(),
      UI.button('➕ Add', { variant: 'primary', block: true, onClick: () => openForm() }), gap(8),
      UI.button('🧾 Split a bill', { block: true, onClick: () => MoneySplitUI.open() }), gap());

    if (!MoneyDebts.all().length) {
      root.append(UI.card({}, UI.emptyState({
        mark: '🤝', title: 'No debts yet',
        message: 'Keep track of money you borrowed or lent, so nobody has to remember.',
        actionLabel: '➕ Add', onAction: () => openForm()
      })));
      return;
    }

    const ps = MoneyDebts.persons();
    const open = ps.filter((p) => p.open)
      .sort((a, b) => (a.nextDue || '9999').localeCompare(b.nextDue || '9999') || a.name.localeCompare(b.name));
    const closed = ps.filter((p) => !p.open).sort((a, b) => a.name.localeCompare(b.name));

    root.append(summaryCard(), gap(),
      UI.card({ title: 'People', icon: '👥' },
        open.length ? h('div', {}, open.map(personRow)) : h('p', { class: 'muted', text: 'Everyone is settled. 🌿' }),
        open.length ? h('p', { class: 'muted', style: 'margin-top:8px', text: 'Tap a person to see the balance and every transaction.' }) : null));

    if (closed.length) {
      root.append(gap(), UI.card({ title: 'Settled', icon: '✅' }, h('div', {}, closed.slice(0, 10).map((p) => h('div', { class: 'task-row' },
        h('button', { type: 'button', class: 'task-main', onClick: () => openPerson(p.key) },
          h('span', { class: 'task-title ms-done', text: '👤 ' + p.name }),
          h('span', { class: 'task-sub muted', text: plural(p.debts.length, 'entry').replace('entrys', 'entries') })),
        h('span', { class: 'money-amt', text: '✅' }))))));
    }
  }

  return { render, openPerson, openDebt };
})();