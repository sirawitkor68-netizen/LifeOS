/* LifeOS pie.js: doughnut chart drawn with CSS (conic-gradient) + legend. Works in every theme.
   parts: [{ emoji, name, total, color, pct }]. Tap a slice to see its amount. */
window.Pie = (() => {
  'use strict';
  const { h } = UI;

  const pctText = (p) => (p.pct < 1 ? '<1%' : Math.round(p.pct) + '%');

  // o: { center, sub }. Returns null when there is nothing to draw.
  function make(parts, o) {
    const opts = o || {};
    const total = parts.reduce((n, p) => n + p.total, 0);
    if (!parts.length || !(total > 0)) return null;

    const edges = [];
    const stops = [];
    let a = 0;
    parts.forEach((p) => {
      const b = a + (p.total / total) * 360;
      edges.push([a, b]);
      if (parts.length > 1) {
        const cut = Math.max(a, b - 1.2);
        stops.push(p.color + ' ' + a.toFixed(2) + 'deg ' + cut.toFixed(2) + 'deg');
        stops.push('var(--shadow) ' + cut.toFixed(2) + 'deg ' + b.toFixed(2) + 'deg');
      } else {
        stops.push(p.color + ' 0deg 360deg');
      }
      a = b;
    });

    const el = h('div', {
      class: 'pie', role: 'img',
      'aria-label': 'Pie chart: ' + parts.map((p) => p.name + ' ' + pctText(p)).join(', '),
      style: 'background:conic-gradient(' + stops.join(',') + ')'
    }, h('div', { class: 'pie-hole' },
      h('div', { class: 'pie-c1', text: opts.center || '' }),
      opts.sub ? h('div', { class: 'pie-c2 muted', text: opts.sub }) : null));

    el.addEventListener('click', (ev) => {
      const r = el.getBoundingClientRect();
      const dx = ev.clientX - (r.left + r.width / 2);
      const dy = ev.clientY - (r.top + r.height / 2);
      const dist = Math.hypot(dx, dy);
      if (dist < r.width * 0.28 || dist > r.width / 2) return;
      let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      const i = edges.findIndex((e) => deg >= e[0] && deg < e[1]);
      if (i >= 0) UI.toast(parts[i].emoji + ' ' + parts[i].name + ': ' + (opts.fmt || Money.fmt)(parts[i].total) + ' (' + pctText(parts[i]) + ')', { ms: 3500 });
    });

    return h('div', { class: 'pie-wrap' }, el);
  }

  function legend(parts, fmt) {
    const f = fmt || Money.fmt;
    return h('div', { style: 'margin-top:8px' }, parts.map((p) => h('div', { class: 'legend-row' },
      h('span', { class: 'swatch', style: 'background:' + p.color }),
      h('span', { class: 'legend-name', text: p.emoji + ' ' + p.name }),
      h('span', { class: 'legend-val', text: f(p.total) + '  ' + pctText(p) }))));
  }

  return { make, legend };
})();