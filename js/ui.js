/* LifeOS ui.js: shared building blocks.
   h() builds elements with textContent, so user text can never inject HTML. */
const UI = (() => {
  'use strict';

  function h(tag, props, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, v === true ? '' : v);
    }
    // flat(Infinity): arrays nested at any depth are expanded (this fixed the Today screen bug)
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false) continue;
      node.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return node;
  }

  const byId = (id) => document.getElementById(id);
  const clamp01 = (n) => Math.max(0, Math.min(1, Number(n) || 0));

  function pageHeader(title, subtitle) {
    return h('header', { class: 'page-header' },
      h('h1', { text: title }),
      subtitle ? h('p', { class: 'muted', text: subtitle }) : null);
  }

  // opts: { title, icon (emoji), class }
  function card(opts, ...kids) {
    const o = opts || {};
    return h('section', { class: 'card' + (o.class ? ' ' + o.class : '') },
      o.title
        ? h('div', { class: 'card-title' },
            o.icon ? h('span', { class: 'ico', 'aria-hidden': 'true', text: o.icon }) : null,
            o.title)
        : null,
      kids);
  }

  function button(label, opts) {
    const o = opts || {};
    const cls = ['btn', o.variant ? 'btn-' + o.variant : '', o.block ? 'btn-block' : ''].filter(Boolean).join(' ');
    return h('button', { type: 'button', class: cls, onClick: o.onClick }, label);
  }

  function chip(label, opts) {
    const o = opts || {};
    return h('button', {
      type: 'button',
      class: 'chip' + (o.active ? ' active' : ''),
      'aria-pressed': o.active ? 'true' : 'false',
      onClick: o.onClick
    }, label);
  }

  function progressBar(value) {
    const pct = Math.round(clamp01(value) * 100);
    return h('div', {
      class: 'bar', role: 'progressbar',
      'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct
    }, h('span', { style: '--p:' + pct }));
  }

  function progressRing(value, opts) {
    const o = opts || {};
    const pct = Math.round(clamp01(value) * 100);
    return h('div', { class: 'ring', style: '--p:' + pct + ';--size:' + (o.size || 72) + 'px' },
      h('span', { text: o.label != null ? o.label : pct + '%' }));
  }

  function toast(message, opts) {
    const o = opts || {};
    const t = h('div', { class: 'toast' + (o.tone ? ' ' + o.tone : ''), text: message });
    byId('toast-root').append(t);
    setTimeout(() => t.remove(), o.ms || 2600);
  }

  function modal(opts) {
    const o = opts || {};
    const prevFocus = document.activeElement;
    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title || 'Dialog' },
      o.title ? h('h2', { text: o.title }) : null,
      h('div', { class: 'sheet-body' }, o.content),
      o.actions && o.actions.length ? h('div', { class: 'sheet-actions' }, o.actions) : null);
    const overlay = h('div', { class: 'overlay' }, sheet);

    function onKey(e) { if (e.key === 'Escape') close(); }
    function close() {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
      if (prevFocus && prevFocus.focus) prevFocus.focus();
      if (o.onClose) o.onClose();
    }
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);
    byId('overlay-root').append(overlay);
    return { close, sheet };
  }

  function confirm(opts) {
    const o = opts || {};
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; resolve(v); } };
      const m = modal({
        title: o.title || 'Are you sure?',
        content: h('p', { class: 'muted', text: o.message || '' }),
        onClose: () => finish(false),
        actions: [
          button(o.cancelText || 'Cancel', { onClick: () => m.close() }),
          button(o.confirmText || 'Confirm', {
            variant: o.danger ? 'danger' : 'primary',
            onClick: () => { finish(true); m.close(); }
          })
        ]
      });
    });
  }

  function emptyState(opts) {
    const o = opts || {};
    return h('div', { class: 'empty' },
      h('div', { class: 'empty-mark', 'aria-hidden': 'true', text: o.mark || '🌱' }),
      h('h3', { text: o.title || 'Nothing here yet' }),
      o.message ? h('p', { text: o.message }) : null,
      o.actionLabel ? button(o.actionLabel, { variant: 'primary', onClick: o.onAction }) : null);
  }

  function celebrate(message) {
    const el = h('div', { class: 'celebrate', 'aria-hidden': 'true' },
      h('div', { class: 'celebrate-badge', text: '⭐' }),
      h('div', { class: 'celebrate-text', text: message || 'Done' }));
    byId('overlay-root').append(el);
    setTimeout(() => el.remove(), 1500);
  }

  return { h, pageHeader, card, button, chip, progressBar, progressRing, toast, modal, confirm, emptyState, celebrate };
})();