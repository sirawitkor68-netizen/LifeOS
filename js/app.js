/* LifeOS app.js: hash router, tab bar, + button, placeholder screens. */
(() => {
  'use strict';
  const { h } = UI;

  function placeholder(title, mark, message) {
    return (root) => {
      root.append(UI.pageHeader(title), UI.card({}, UI.emptyState({ mark, title: 'Coming in a later phase', message })));
    };
  }

  function renderMore(root) {
    const row = (icon, label, href, disabled) => h(disabled ? 'div' : 'a',
      { class: 'list-row' + (disabled ? ' disabled' : ''), href: disabled ? null : href },
      h('span', { class: 'ico', 'aria-hidden': 'true', text: icon }),
      h('span', { text: label }),
      h('span', { class: 'chev', text: disabled ? 'Later' : '›' }));

    root.append(
      UI.pageHeader('More', 'Everything else'),
      UI.button('📊 Progress', { variant: 'primary', block: true, onClick: () => { location.hash = '#/progress'; } }),
      UI.button('📈 My stats', { block: true, onClick: () => { location.hash = '#/stats'; } }),
      UI.card({},
        h('div', { class: 'list' },
          row('✅', 'Tasks', '#/tasks', false),
          row('⚔️', 'Quests', '#/quests', false),
          row('🏝️', 'My island', '#/island', false),
          row('🐾', 'My buddy', '#/buddy', false),
          row('🎨', 'Look and feel', '#/look', false),
          row('⚙️', 'Settings and backup', '#/settings', false),
          row('💪', 'Habits', '#/habits', false),
          row('💊', 'Meds and vitamins', '#/meds', false),
          row('🙂', 'Moods and diary', '#/moods', false),
          row('🎓', 'University', '', true),
          row('📝', 'Reviews', '', true),
          row('🚀', 'Life and career', '', true))));
  }

  function renderSettings(root) {
    if (window.LifeOSSettings && typeof window.LifeOSSettings.render === 'function') {
      window.LifeOSSettings.render(root);
      return;
    }
    root.append(UI.pageHeader('Settings'), UI.card({}, UI.emptyState({ title: 'Settings not loaded' })));
  }

  /* ---------- router ---------- */
  // sec = section accent colour (see base.css), fab = show the + button
  const routes = {
    today:    { tab: 'today',  sec: '',       fab: true,  render: (root, p) => window.TodayUI.render(root, p) },
    plan:     { tab: 'today',  sec: '',       fab: false, render: (root, p) => window.PlanUI.render(root, p) },
    checkin:  { tab: 'today',  sec: 'mind',   fab: false, render: (root, p) => window.CheckinUI.render(root, p) },
    focus:    { tab: 'today',  sec: 'study',  fab: false, render: (root, p) => window.FocusUI.render(root, p) },
    buddy:    { tab: 'today',  sec: 'family', fab: false, render: (root, p) => window.BuddyUI.render(root, p) },
    island:   { tab: 'today',  sec: 'future', fab: false, render: (root, p) => window.IslandUI.render(root, p) },
    tasks:    { tab: 'more',   sec: 'study',  fab: true,  render: (root, p) => window.TasksUI.render(root, p) },
    quests:   { tab: 'more',   sec: 'quests', fab: false, render: (root, p) => window.QuestsUI.render(root, p) },
    money:    { tab: 'money',  sec: 'money',  fab: false, render: (root, p) => window.MoneyUI.render(root, p) },
    more:     { tab: 'more',   sec: 'mind',   fab: false, render: renderMore },
    eat:      { tab: 'eat',    sec: 'health', fab: true,  render: (root, p) => window.EatUI.render(root, p) },
    settings: { tab: 'more',   sec: 'mind',   fab: false, render: renderSettings },
    look:     { tab: 'more',   sec: 'mind',   fab: false, render: (root) => window.LifeOSLook.render(root) },
    stats:    { tab: 'more',   sec: 'mind',   fab: false, render: (root) => window.LifeStatsUI.render(root) },
    progress: { tab: 'more',   sec: 'health', fab: false, render: (root) => window.ProgressUI.render(root) },
    habits:   { tab: 'more',   sec: 'health', fab: false, render: (root) => window.HabitsEditUI.render(root) },
    meds:     { tab: 'more',   sec: 'health', fab: false, render: (root) => window.MedsUI.render(root) },
    moods:    { tab: 'more',   sec: 'mind',   fab: false, render: (root) => window.MoodsUI.render(root) }
  };

  function parseHash() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    // The Trophy Room became the island. Old links still work.
    if (parts[0] === 'quests' && parts[1] === 'trophies') return { name: 'island', params: [] };
    if (!routes[parts[0]]) return { name: 'today', params: [] };
    return { name: parts[0], params: parts.slice(1) };
  }

  function render(keepScroll) {
    const { name, params } = parseHash();
    const route = routes[name];
    const y = window.scrollY;
    const view = document.getElementById('view');
    view.replaceChildren();
    view.dataset.sec = route.sec || '';
    try {
      route.render(view, params);
    } catch (e) {
      console.error(e);
      view.replaceChildren(UI.pageHeader('Oops'),
        UI.card({}, h('p', { class: 'muted', text: String((e && e.message) || e) })));
    }
    document.querySelectorAll('#tabbar a').forEach((a) => {
      a.classList.toggle('active', a.dataset.tab === route.tab);
    });
    const fab = document.getElementById('fab');
    fab.hidden = !route.fab;
    document.body.classList.toggle('has-fab', !!route.fab);
    window.scrollTo(0, keepScroll === true ? y : 0);
  }

  window.LifeOSApp = { refresh: () => render(true) };

  /* ---------- boot ---------- */
  Store.init();
  LifeOSLook.apply();
  Quests.ensureSeed();

  Store.on('corrupt', (d) => UI.toast('Data "' + d.name + '" could not be read. Nothing was overwritten.', { tone: 'danger', ms: 6000 }));
  Store.on('error', (d) => UI.toast('Storage problem: ' + d.type, { tone: 'danger', ms: 6000 }));

  document.getElementById('fab').addEventListener('click', () => AddMenu.open());
  window.addEventListener('hashchange', () => render(false));
  render(false);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch((err) => console.info('Service worker not active:', err.message));
    });
  }
})();