/* LifeOS money-split-ui.js: the Split a bill form, the bill pop-up (Paid me), and the Shared bills card. */
window.MoneySplitUI = (() => {
  'use strict';
  const { h } = UI;
  const S = MoneySplit;

  const refresh = () => LifeOSApp.refresh();
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const fmt = Money.fmt;
  const round2 = (n) => Math.round(n * 100) / 100;
  const key = (n) => String(n || '').trim().toLowerCase();
  const block = (text, ...kids) => h('div', {}, h('div', { class: 'form-label', text }), kids);
  const line = (label, value) => h('div', { class: 'cat-head' }, h('span', { text: label }), h('span', { text: value }));
  const ADD = [100, 500, 1000, 2000];

  /* ---------- the form ---------- */
  function open() {
    const cats = Money.cats();
    const lastCat = Store.settings().lastMoneyCat;
    const st = {
      acct: Store.settings().lastMoneyAcct === 'card' ? 'card' : 'bank',
      total: 0, cat: cats.some((c) => c.id === lastCat) ? lastCat : cats[0].id, note: '',
      people: [], includeMe: true, mode: 'equal', custom: {}
    };
    const date = MoneyPick.date({});
    const snapshot = () => ({
      acct: st.acct, total: st.total, cat: st.cat, date: date.get(), note: st.note,
      people: st.people, includeMe: st.includeMe, mode: st.mode, custom: st.custom
    });

    const topBox = h('div', { class: 'stack' });
    const peopleBox = h('div', { class: 'stack' });
    const optBox = h('div', { class: 'stack' });
    const customBox = h('div', { class: 'stack' });
    const previewBox = h('div', { class: 'stack' });

    const totalInput = h('input', {
      type: 'number', inputmode: 'decimal', min: 0, step: 'any', class: 'amount-input',
      'aria-label': 'Bill total in baht', placeholder: '0'
    });
    totalInput.addEventListener('input', () => { st.total = Number(totalInput.value) || 0; preview(); });
    const setTotal = (n) => { st.total = round2(n); totalInput.value = st.total ? String(st.total) : ''; preview(); };
    const totalChips = h('div', { class: 'btn-group' },
      ADD.map((n) => UI.chip('+' + n, { onClick: () => setTotal(st.total + n) })),
      UI.chip('↩️ Clear', { onClick: () => setTotal(0) }));

    const noteInput = h('input', { type: 'text', maxlength: 60, placeholder: 'e.g. Shabu dinner', 'aria-label': 'Note' });
    noteInput.addEventListener('input', () => { st.note = noteInput.value; });

    const nameInput = h('input', {
      type: 'text', maxlength: 30, placeholder: 'Type a name, e.g. Mai', 'aria-label': 'Person name',
      onKeydown: (e) => { if (e.key === 'Enter') addName(); }
    });
    function addName() {
      const name = nameInput.value.trim().slice(0, 30);
      if (!name) { UI.toast('Type a name first.', { tone: 'danger' }); return; }
      if (!st.people.some((p) => key(p) === key(name))) st.people.push(name);
      nameInput.value = '';
      draw();
    }

    function preview() {
      const c = S.compute(snapshot());
      if (!c.ok) { previewBox.replaceChildren(h('p', { class: 'muted', text: c.error })); return; }
      previewBox.replaceChildren(
        h('div', { class: 'form-label', text: 'Who pays what' }),
        c.mine > 0 ? line('🙋 Your share', fmt(c.mine)) : null,
        ...c.shares.map((s) => line('👤 ' + s.name, fmt(s.amount))),
        h('p', { class: 'task-sub muted', text: st.acct === 'bank'
          ? 'Your bank goes down by the full ' + fmt(c.total) + '. Only your share counts as spending. The rest is owed to you.'
          : 'Your card owed goes up by the full ' + fmt(c.total) + '. Your bank does not change. Only your share counts as spending. When someone pays you back, it goes into your bank.' }));
    }

    function draw() {
      topBox.replaceChildren(
        block('Paid with', h('div', { class: 'btn-group' }, [['bank', '🏦 Bank'], ['card', '💳 Card']].map(([id, label]) => UI.chip(label, {
          active: st.acct === id, onClick: () => { st.acct = id; draw(); }
        })))),
        block('What was it for?', h('div', { class: 'btn-group' }, cats.map((c) => UI.chip(c.emoji + ' ' + c.name, {
          active: st.cat === c.id, onClick: () => { st.cat = c.id; draw(); }
        })))));

      const known = MoneyDebts.people().slice();
      st.people.forEach((n) => { if (!known.some((k) => key(k) === key(n))) known.push(n); });
      const has = (n) => st.people.some((p) => key(p) === key(n));
      const toggle = (n) => {
        st.people = has(n) ? st.people.filter((p) => key(p) !== key(n)) : [...st.people, n];
        draw();
      };
      peopleBox.replaceChildren(
        known.length
          ? h('div', { class: 'btn-group' }, known.map((n) => UI.chip('👤 ' + n, { active: has(n), onClick: () => toggle(n) })))
          : h('p', { class: 'muted', text: 'Type a name below to add your first person.' }),
        nameInput,
        UI.button('➕ Add this person', { onClick: addName }));

      optBox.replaceChildren(
        h('div', { class: 'btn-group' }, UI.chip(st.includeMe ? '✅ I am in the split' : '⬜ I am not in the split', {
          onClick: () => { st.includeMe = !st.includeMe; draw(); }
        })),
        h('div', { class: 'btn-group' },
          UI.chip('⚖️ Equal', { active: st.mode === 'equal', onClick: () => { st.mode = 'equal'; draw(); } }),
          UI.chip('✏️ Custom amounts', { active: st.mode === 'custom', onClick: () => { st.mode = 'custom'; draw(); } })));

      if (st.mode === 'custom' && st.people.length) {
        customBox.replaceChildren(
          h('p', { class: 'muted', text: 'Type what each person owes. ' + (st.includeMe ? 'Your share is whatever is left.' : 'The amounts must add up to the bill.') }),
          ...st.people.map((n) => {
            const inp = h('input', {
              type: 'number', inputmode: 'decimal', min: 0, step: 'any', class: 'amount-input',
              'aria-label': 'Amount for ' + n, placeholder: '0'
            });
            if (st.custom[key(n)]) inp.value = String(st.custom[key(n)]);
            inp.addEventListener('input', () => { st.custom[key(n)] = inp.value; preview(); });
            return block('👤 ' + n, inp);
          }));
      } else {
        customBox.replaceChildren();
      }
      preview();
    }

    function save() {
      const res = S.create(snapshot());
      if (!QX.report(res, '🧾 Bill split')) return;
      Store.saveSettings({ lastMoneyAcct: st.acct, lastMoneyCat: st.cat });
      m.close();
      refresh();
    }

    draw();
    const m = UI.modal({
      title: '🧾 Split a bill',
      content: h('div', { class: 'stack' },
        topBox,
        block('Bill total (baht)', totalInput, h('div', { style: 'height:10px' }), totalChips),
        block('When?', date.el),
        block('Who shared it with you?', peopleBox),
        optBox, customBox,
        block('Note (optional)', noteInput),
        previewBox),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        UI.button('Split bill', { variant: 'primary', onClick: save })
      ]
    });
  }

  /* ---------- one bill: who has paid me ---------- */
  function openSplit(id) {
    const sp = S.get(id);
    if (!sp) { UI.toast('That bill was not found.'); return; }
    const debts = S.debtsOf(id).slice().sort((a, b) => String(a.person).localeCompare(String(b.person)));
    const sum = S.summary(id);

    function payFull(d) {
      const left = MoneyDebts.left(d);
      const res = MoneyDebts.settle(d.id);
      if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
      m.close();
      refresh();
      if (S.summary(id).left <= 0) UI.celebrate('All paid back');
      else UI.toast('💸 ' + fmt(left) + ' went into your bank', { tone: 'success' });
      openSplit(id);
    }

    const personBlock = (d) => {
      const left = MoneyDebts.left(d);
      const done = MoneyDebts.isSettled(d);
      return h('div', { class: 'stack' },
        line('👤 ' + d.person, done ? '✅ ' + fmt(d.amount) : fmt(left) + ' of ' + fmt(d.amount)),
        done ? null : h('div', { class: 'btn-group' },
          UI.button('✅ Paid in full', { variant: 'primary', onClick: () => payFull(d) }),
          UI.button('💸 Part', { onClick: () => { m.close(); MoneyDebtsUI.openDebt(d.id); } })));
    };

    const m = UI.modal({
      title: '🧾 ' + (sp.note || 'Shared bill'),
      content: h('div', { class: 'stack' },
        h('p', { class: 'next-text', text: fmt(sp.total) }),
        h('p', { class: 'muted', text: Money.dayLabel(sp.date) + '  |  paid with ' + (sp.acct === 'card' ? '💳 card' : '🏦 bank')
          + (sp.mine > 0 ? '  |  your share ' + fmt(sp.mine) : '  |  you are not in the split') }),
        ...debts.map(personBlock),
        sum.left > 0
          ? h('p', { class: 'muted', text: fmt(sum.left) + ' still to come back. When someone pays, tap Paid in full and the money goes into your bank.' })
          : h('p', { text: '🌿 Everyone has paid you back.' })),
      actions: [
        UI.button('🗑️ Delete split', {
          variant: 'danger',
          onClick: async () => {
            const ok = await UI.confirm({
              title: 'Delete this split?',
              message: 'The bill and the amounts owed are removed, as if it never happened.',
              confirmText: 'Delete', danger: true
            });
            if (!ok) return;
            const res = S.remove(id);
            if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
            m.close();
            UI.toast('Deleted');
            refresh();
          }
        }),
        UI.button('Close', { variant: 'primary', onClick: () => m.close() })
      ]
    });
  }

  /* ---------- the card on Money ---------- */
  function listParts() {
    const list = S.all().sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt)));
    if (!list.length) return [];
    const totalLeft = round2(list.reduce((n, sp) => n + S.summary(sp.id).left, 0));
    const rows = list.slice(0, 5).map((sp) => {
      const s = S.summary(sp.id);
      return h('div', { class: 'task-row' },
        h('button', { type: 'button', class: 'task-main', onClick: () => openSplit(sp.id) },
          h('span', { class: 'task-title', text: '🧾 ' + (sp.note || 'Shared bill') }),
          h('span', { class: 'task-sub muted', text: Money.dayLabel(sp.date) + '  |  ' + fmt(sp.total) + '  |  ' + s.paid + ' of ' + s.count + ' paid' })),
        h('span', { class: 'money-amt', text: s.left > 0 ? fmt(s.left) : '✅' }));
    });
    return [UI.card({ title: 'Shared bills', icon: '🧾' },
      h('p', { class: 'muted', text: totalLeft > 0 ? fmt(totalLeft) + ' still to come back to you.' : 'Everyone has paid you back. 🌿' }),
      h('div', {}, rows)), gap()];
  }

  return { open, openSplit, listParts };
})();
