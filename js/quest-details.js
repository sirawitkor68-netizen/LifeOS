/* LifeOS quest-details.js: optional quest details (why, finish line, target date, pages).
   Anything skipped can be added later by tapping. Adding a detail is not "progress". */
window.QDetails = (() => {
  'use strict';
  const { h } = UI;

  const KINDS = {
    why:   { icon: '💭', short: 'Why it matters', question: 'Why does this matter to you?' },
    done:  { icon: '🏁', short: 'Finish line', question: 'What does "done" look like?' },
    date:  { icon: '📅', short: 'Target date', question: 'When would you like to be done?' },
    pages: { icon: '📖', short: 'Total pages', question: 'How many pages is the book?' }
  };
  const blank = (s) => !s || !String(s).trim();

  function missing(q) {
    const out = [];
    if (blank(q.why)) out.push('why');
    if (blank(q.definitionOfDone)) out.push('done');
    if (blank(q.deadline) && !q.noDeadline) out.push('date');
    if (q.type === 'book' && q.book && !(q.book.totalPages > 0)) out.push('pages');
    return out;
  }

  function fieldFor(kind, q) {
    const k = KINDS[kind];
    if (kind === 'why') return { key: 'v', label: k.question, chips: Pick.WHY, multiline: true, optional: true };
    if (kind === 'done') return { key: 'v', label: k.question, finishLine: q.type, optional: true };
    if (kind === 'date') return { key: 'v', label: k.question, dates: [7, 14, 30, 90], noDate: true, optional: true };
    return { key: 'v', label: k.question, stepper: { min: 1, max: 5000, step: 10 }, value: 200, optional: true };
  }

  function patchFor(kind, q, v) {
    if (kind === 'why') return { why: v };
    if (kind === 'done') return { definitionOfDone: v };
    if (kind === 'date') return v === 'none' ? { noDeadline: true, deadline: '' } : { deadline: v };
    return { book: { ...q.book, totalPages: Math.max(1, Math.floor(Number(v) || 0)) } };
  }

  // Shows a tap pop-up. Resolves true if something was saved.
  async function ask(id, kind, intro) {
    const q = Quests.get(id);
    if (!q || !KINDS[kind]) return false;
    const k = KINDS[kind];
    const r = await QX.askFields({
      title: k.icon + ' ' + k.short,
      message: intro || 'Totally optional. Tap one, or decide later.',
      fields: [fieldFor(kind, q)],
      confirmText: 'Save',
      altLabel: '🤷 Decide later'
    });
    if (!r || r.__alt) return false;
    const v = r.v;
    if (v === '' || v == null) return false;
    if (!Store.update('quests', id, patchFor(kind, q, v))) {
      UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger', ms: 5000 });
      return false;
    }
    UI.toast('Saved', { tone: 'success' });
    return true;
  }

  // A card for the quest page, or null when nothing is missing.
  function card(q) {
    const miss = missing(q);
    if (!miss.length) return null;
    return UI.card({ title: 'Add details (optional)', icon: '🧩' },
      h('p', { class: 'muted', text: 'Not needed to get going. Tap one whenever you feel like it.' }),
      h('div', { style: 'height:10px' }),
      h('div', { class: 'btn-group' }, miss.map((kind) => UI.button(KINDS[kind].icon + ' ' + KINDS[kind].short, {
        onClick: async () => { if (await ask(q.id, kind)) LifeOSApp.refresh(); }
      }))));
  }

  function apply(id, kind, v) {
    const q = Quests.get(id);
    if (!q || !KINDS[kind]) return false;
    return !!Store.update('quests', id, patchFor(kind, q, v));
  }

  return { KINDS, missing, ask, card, apply };
})();