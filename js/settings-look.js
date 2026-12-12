/* LifeOS settings-look.js: theme picker, pixel-font switch, and apply() for the saved look. */
window.LifeOSLook = (() => {
  'use strict';
  const { h } = UI;

  const THEMES = [
    { id: 'sunset',  emoji: '🌅', name: 'Sunset Pop',   note: 'Plum, orange and pink (default)', bg: '#1E1330', colors: ['#1E1330', '#2B1B45', '#FF8A3D', '#FF4F8B'] },
    { id: 'neon',    emoji: '🕹️', name: 'Neon Arcade',  note: 'Deep navy with glowing pink and violet', bg: '#0B0720', colors: ['#0B0720', '#221858', '#FF3DCB', '#29F2C8'] },
    { id: 'ocean',   emoji: '🌊', name: 'Ocean',        note: 'Teal and blue', bg: '#062B3A', colors: ['#062B3A', '#125670', '#3DD6E8', '#5B9BFF'] },
    { id: 'candy',   emoji: '🍭', name: 'Candy Light',  note: 'Light pastel with bright cards', bg: '#FFF3FB', colors: ['#FFF3FB', '#FFFFFF', '#FF7AB0', '#FFE27A'] },
    { id: 'gameboy', emoji: '👾', name: 'Game Boy',     note: 'Four retro greens', bg: '#8BAC0F', colors: ['#0F380F', '#306230', '#8BAC0F', '#9BBC0F'] }
  ];
  // Unknown or old values (like "dark" from Phase 0) fall back to Sunset Pop.
  const byId = (id) => THEMES.find((t) => t.id === id) || THEMES[0];

  function apply() {
    const s = Store.settings();
    const t = byId(s.theme);
    const root = document.documentElement;
    root.dataset.theme = t.id;
    root.dataset.pixel = s.pixelFont ? 'on' : 'off';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t.bg);
  }

  function save(patch) {
    if (!Store.saveSettings(patch)) { UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger', ms: 5000 }); return false; }
    apply();
    LifeOSApp.refresh();
    return true;
  }

  function themeButton(t, active) {
    return h('button', {
      type: 'button',
      class: 'theme-card' + (active ? ' active' : ''),
      'aria-pressed': active ? 'true' : 'false',
      onClick: () => save({ theme: t.id })
    },
      h('span', { class: 'swatches', 'aria-hidden': 'true' }, t.colors.map((c) => h('span', { style: 'background:' + c }))),
      h('span', { class: 'theme-text' },
        h('span', { class: 'theme-name', text: t.emoji + ' ' + t.name }),
        h('span', { class: 'theme-note', text: t.note })),
      active ? h('span', { class: 'badge ok', text: 'In use' }) : null);
  }

  function render(root) {
    const s = Store.settings();
    const current = byId(s.theme).id;

    root.append(
      UI.pageHeader('Look', 'Pick your style'),
      UI.card({ title: 'Theme', icon: '🎨' },
        h('div', { class: 'stack' }, THEMES.map((t) => themeButton(t, t.id === current)))),
      h('div', { style: 'height:12px' }),
      UI.card({ title: 'Pixel font everywhere', icon: '🔤' },
        h('div', { class: 'stack' },
          h('p', { class: 'muted', text: 'Off: only titles, buttons and labels are pixel style, and longer text stays easy to read. On: everything is pixel style.' }),
          h('div', { class: 'btn-group' },
            UI.chip('Off', { active: !s.pixelFont, onClick: () => save({ pixelFont: false }) }),
            UI.chip('On', { active: !!s.pixelFont, onClick: () => save({ pixelFont: true }) })))),
      h('div', { style: 'height:12px' }),
      UI.button('Back to More', { onClick: () => { location.hash = '#/more'; } }));
  }

  return { render, apply };
})();