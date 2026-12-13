/* LifeOS quests-common.js: helpers shared by the Quests screens. */
window.QX = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const go = (hash) => { location.hash = hash; };
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  function fmtDay(key) {
    if (!key) return '';
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', dateStyle: 'medium' })
      .format(new Date(key + 'T00:00:00Z'));
  }
  const fmtStamp = (iso) => fmtDay(Store.todayKey(new Date(iso)));
  const backLink = (href, label) => h('a', { class: 'back-link', href: href || '#/quests', text: label || '‹ Quests' });

  const TYPES = {
    project: { emoji: '🛠️', label: 'Project' },
    book: { emoji: '📚', label: 'Book' },
    fitness: { emoji: '💪', label: 'Fitness' }
  };
  const typeOf = (q) => TYPES[q.type] || TYPES.project;
  const typeIcon = (q) => typeOf(q).emoji;
  const typeLabel = (q) => typeOf(q).label;

  function statusBadge(q) {
    if (q.status === 'active') {
      return Quests.isStale(q)
        ? h('span', { class: 'badge warn', text: '⚠️ Stale' })
        : h('span', { class: 'badge ok', text: '▶️ Active' });
    }
    const names = { idea: '💡 Idea', finished: '🏆 Finished', paused: '⏸️ Paused', ended: '🍂 Ended' };
    return h('span', { class: 'badge', text: names[q.status] || q.status });
  }

  function coolingText(q) {
    const left = Quests.coolingLeft(q);
    return left > 0 ? '⏳ Cooling: ' + plural(left, 'day') + ' left' : '✅ Ready to start';
  }

  /* ---------- pop-up form ---------- */
  // Field types: options (tap one), chips (suggestions + write my own), dates (date chips),
  // stepper, finishLine (templates), or a plain input / textarea.
  // Resolves to an object of values, { __alt: true }, or null if cancelled.
  function control(f) {
    if (f.finishLine) return Pick.finishLine({ type: f.finishLine, value: f.value });
    if (f.stepper) return Pick.stepper({ ...f.stepper, value: f.value != null ? f.value : f.stepper.def, aria: f.label });
    if (f.options) return Pick.chips({ items: f.options, value: f.value, own: false, first: true, aria: f.label });
    if (f.chips) {
      return Pick.chips({
        items: f.chips, value: f.value, later: !!f.optional, aria: f.label,
        own: { multiline: !!f.multiline, placeholder: f.placeholder || '' }
      });
    }
    if (f.dates) {
      return Pick.chips({
        items: Pick.dateItems(f.dates, !!f.noDate), value: f.value, later: !!f.optional, aria: f.label,
        own: { label: '🔎 Pick date', type: 'date' }
      });
    }
    const el = f.multiline
      ? h('textarea', { rows: 3, placeholder: f.placeholder || '' })
      : h('input', { type: f.type || 'text', placeholder: f.placeholder || '', inputmode: f.inputmode || null });
    el.setAttribute('aria-label', f.label);
    if (f.value != null && f.value !== '') el.value = f.value;
    return { el, get: () => el.value.trim(), focus: () => el.focus() };
  }

  function askFields(o) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; resolve(v); } };
      const ctl = {};
      const blocks = o.fields.map((f) => {
        const c = control(f);
        ctl[f.key] = c;
        return h('div', {}, h('div', { class: 'form-label', text: f.label }), c.el);
      });

      const m = UI.modal({
        title: o.title,
        content: h('div', { class: 'stack' }, o.message ? h('p', { class: 'muted', text: o.message }) : null, blocks),
        onClose: () => finish(null),
        actions: [
          UI.button('Cancel', { onClick: () => m.close() }),
          o.altLabel ? UI.button(o.altLabel, { onClick: () => { finish({ __alt: true }); m.close(); } }) : null,
          UI.button(o.confirmText || 'Save', {
            variant: 'primary',
            onClick: () => {
              const values = {};
              for (const f of o.fields) {
                const v = ctl[f.key].get();
                if ((v === '' || v == null) && !f.optional) { UI.toast('Please choose or fill in: ' + f.label, { tone: 'danger' }); return; }
                values[f.key] = v;
              }
              finish(values);
              m.close();
            }
          })
        ].filter(Boolean)
      });
      const first = ctl[o.fields[0].key];
      if (first && first.focus) setTimeout(() => first.focus(), 60);
    });
  }

  function report(res, okMessage) {
    if (res.ok) { if (okMessage) UI.toast(okMessage, { tone: 'success' }); return true; }
    UI.toast(res.error, { tone: 'danger', ms: 5000 });
    return false;
  }

  return { refresh, go, gap, plural, fmtDay, fmtStamp, backLink, TYPES, typeIcon, typeLabel, statusBadge, coolingText, askFields, report };
})();