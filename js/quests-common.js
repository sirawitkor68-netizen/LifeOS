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
  const typeIcon = (q) => (q.type === 'book' ? '📚' : '🛠️');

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

  /* ---------- generic pop-up form ---------- */
  // fields: [{ key, label, type, multiline, options, value, placeholder, optional }]
  // Resolves to an object of values, { __alt: true }, or null if cancelled.
  function askFields(o) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; resolve(v); } };
      const inputs = {};
      const labels = o.fields.map((f) => {
        let el;
        if (f.options) {
          el = h('select', {}, f.options.map((opt) => h('option', { value: opt, text: opt })));
        } else if (f.multiline) {
          el = h('textarea', { rows: 3, placeholder: f.placeholder || '' });
        } else {
          el = h('input', { type: f.type || 'text', placeholder: f.placeholder || '', inputmode: f.inputmode || null });
        }
        if (f.value != null && f.value !== '') el.value = f.value;
        inputs[f.key] = el;
        return h('label', { class: 'field' }, f.label, el);
      });

      const m = UI.modal({
        title: o.title,
        content: h('div', { class: 'stack' }, o.message ? h('p', { class: 'muted', text: o.message }) : null, labels),
        onClose: () => finish(null),
        actions: [
          UI.button('Cancel', { onClick: () => m.close() }),
          o.altLabel ? UI.button(o.altLabel, { onClick: () => { finish({ __alt: true }); m.close(); } }) : null,
          UI.button(o.confirmText || 'Save', {
            variant: 'primary',
            onClick: () => {
              const values = {};
              for (const f of o.fields) {
                const v = inputs[f.key].value.trim();
                if (!v && !f.optional) { UI.toast('Please fill in: ' + f.label, { tone: 'danger' }); return; }
                values[f.key] = v;
              }
              finish(values);
              m.close();
            }
          })
        ].filter(Boolean)
      });
      const first = o.fields[0] && inputs[o.fields[0].key];
      if (first) setTimeout(() => first.focus(), 60);
    });
  }

  function report(res, okMessage) {
    if (res.ok) { if (okMessage) UI.toast(okMessage, { tone: 'success' }); return true; }
    UI.toast(res.error, { tone: 'danger', ms: 5000 });
    return false;
  }

  return { refresh, go, gap, plural, fmtDay, fmtStamp, backLink, typeIcon, statusBadge, coolingText, askFields, report };
})();