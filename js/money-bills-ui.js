/* LifeOS money-bills-ui.js: Bills screen, bill pop-up, add / edit form. */
window.MoneyBillsUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const block = (text, ...kids) => h('div', {}, h('div', { class: 'form-label', text }), kids);
  const NAMES = ['Rent', 'Phone', 'Internet', 'Electricity', 'Water', 'Subscription', 'Insurance', 'Loan'];
  const DAYS = [1, 5, 10, 15, 20, 25, 28];
  const BADGE = {
    paid: ['badge ok', '✅ Paid'], skipped: ['badge', '⏭️ Skipped'], due: ['badge', '⏳ Due'], late: ['badge warn', '🕰️ Waiting']
  };

  /* ---------- add / edit ---------- */
  function openForm(record) {
    const r = record || null;
    const st = { cat: r ? Money.catOf(r.cat).id : 'bills', day: r ? r.day : 1, dayOther: !!r && !DAYS.includes(r.day) };
    const name = Pick.chips({ items: NAMES, value: r ? r.title : '', aria: 'Bill name', own: { placeholder: 'e.g. Netflix' } });
    const amt = MoneyPick.amount({ value: r ? r.amount : 0, chips: [100, 500, 1000, 5000], aria: 'Bill amount in baht' });
    const catBox = h('div', { class: 'btn-group' });
    const dayBox = h('div', { class: 'stack' });

    function drawCats() {
      catBox.replaceChildren(...Money.cats().map((c) => UI.chip(c.emoji + ' ' + c.name, {
        active: st.cat === c.id, onClick: () => { st.cat = c.id; drawCats(); }
      })));
    }
    function drawDay() {
      const kids = [h('div', { class: 'btn-group' },
        DAYS.map((d) => UI.chip(MoneyPlan.ordinal(d), { active: !st.dayOther && st.day === d, onClick: () => { st.day = d; st.dayOther = false; drawDay(); } })),
        UI.chip('🔎 Other day', { active: st.dayOther, onClick: () => { st.dayOther = true; drawDay(); } }))];
      if (st.dayOther) {
        kids.push(Pick.stepper({ value: st.day, min: 1, max: 28, step: 1, aria: 'Day of the month', onChange: (n) => { st.day = n; } }).el);
      }
      dayBox.replaceChildren(...kids);
    }

    function save() {
      const data = { title: name.get(), amount: amt.get(), cat: st.cat, day: st.day };
      const res = r ? MoneyPlan.updateBill(r.id, data) : MoneyPlan.addBill(data);
      if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
      m.close();
      UI.toast(r ? 'Saved' : '🔁 Bill added. Already paid this month? Tap it and choose Skip.', { tone: 'success', ms: r ? 2600 : 5000 });
      refresh();
    }

    drawCats();
    drawDay();
    const m = UI.modal({
      title: r ? 'Edit bill' : 'New bill',
      content: h('div', { class: 'stack' },
        block('What is it?', name.el),
        block('How much each month? (baht)', amt.el),
        block('Which category?', catBox),
        block('Due on which day?', dayBox),
        h('p', { class: 'muted', text: 'Days go from 1 to 28 so every month works.' })),
      actions: [UI.button('Cancel', { onClick: () => m.close() }), UI.button(r ? 'Save' : 'Add bill', { variant: 'primary', onClick: save })]
    });
  }

  /* ---------- tap a bill ---------- */
  function openBill(id) {
    const b = MoneyPlan.getBill(id);
    if (!b) return;
    const ym = Money.thisMonth();
    const s = MoneyPlan.status(b, ym);
    const act = (label, variant, fn) => UI.button(label, { variant, block: true, onClick: () => { m.close(); fn(); } });
    const done = (res, text) => { if (QX.report(res, text)) refresh(); };

    const m = UI.modal({
      title: Money.catOf(b.cat).emoji + ' ' + b.title,
      content: h('div', { class: 'stack' },
        h('div', { class: 'badges' },
          h('span', { class: BADGE[s][0], text: BADGE[s][1] }),
          h('span', { class: 'badge', text: Money.fmt(b.amount) }),
          h('span', { class: 'badge', text: 'Every ' + MoneyPlan.ordinal(b.day) })),
        s === 'paid' || s === 'skipped'
          ? null
          : act('✅ Mark paid: ' + Money.fmt(b.amount), 'primary', () => done(MoneyPlan.pay(b.id), '💸 Paid. Added to your spending.')),
        s === 'paid' ? act('↩️ Undo paid', '', () => { if (MoneyPlan.unpay(b.id)) { UI.toast('Unmarked'); refresh(); } }) : null,
        s === 'skipped' ? act('↩️ Count it this month again', '', () => done(MoneyPlan.unskip(b.id), 'Back on the list')) : null,
        s === 'due' || s === 'late' ? act('⏭️ Skip this month', '', () => done(MoneyPlan.skip(b.id), 'Skipped this month')) : null,
        act('✏️ Edit', '', () => openForm(b)),
        act('🗑️ Delete bill', 'danger', () => remove(b))),
      actions: [UI.button('Close', { onClick: () => m.close() })]
    });
  }

  async function remove(b) {
    const ok = await UI.confirm({ title: 'Delete "' + b.title + '"?', message: 'Past payments stay in your spending history.', confirmText: 'Delete', danger: true });
    if (!ok) return;
    if (MoneyPlan.removeBill(b.id)) { UI.toast('Deleted'); refresh(); }
  }

  /* ---------- screen ---------- */
  function stat(text, label) {
    return h('div', { class: 'stat' }, h('div', { class: 'stat-n sm', text }), h('div', { class: 'muted', text: label }));
  }

  function row(b, ym) {
    const s = MoneyPlan.status(b, ym);
    const c = Money.catOf(b.cat);
    return h('div', { class: 'task-row' },
      h('button', { type: 'button', class: 'task-main', onClick: () => openBill(b.id) },
        h('span', { class: 'task-title' + (s === 'paid' || s === 'skipped' ? ' ms-done' : ''), text: c.emoji + ' ' + b.title }),
        h('span', { class: 'task-sub muted', text: 'Due ' + Money.dayLabel(MoneyPlan.dueDate(b, ym)) })),
      h('div', { style: 'text-align:right' },
        h('div', { class: 'money-amt', text: Money.fmt(b.amount) }),
        h('span', { class: BADGE[s][0], text: BADGE[s][1] })));
  }

  function render(root) {
    const ym = Money.thisMonth();
    const list = MoneyPlan.activeBills();
    root.append(
      UI.pageHeader('Bills', 'Things that repeat every month'), MoneyPlanUI.nav('bills'), gap(),
      UI.button('➕ Add bill', { variant: 'primary', block: true, onClick: () => openForm() }), gap());

    if (!list.length) {
      root.append(UI.card({}, UI.emptyState({
        mark: '🔁', title: 'No bills yet', message: 'Add rent, phone or a subscription once, and mark it paid each month with one tap.',
        actionLabel: '➕ Add bill', onAction: () => openForm()
      })));
      return;
    }

    const t = MoneyPlan.billTotals();
    root.append(
      UI.card({ title: Money.monthLabel(ym), icon: '🔁' },
        h('div', { class: 'stat-row' }, stat(Money.fmt(t.total), '🧾 total'), stat(Money.fmt(t.paid), '✅ paid'), stat(Money.fmt(t.left), '⏳ to pay'))),
      gap(),
      UI.card({ title: 'Your bills', icon: '🧾' }, h('div', {}, list.map((b) => row(b, ym)))),
      h('p', { class: 'muted', style: 'margin-top:8px', text: 'Tap a bill to mark it paid. That adds it to your spending automatically.' }));
  }

  return { render, openBill };
})();