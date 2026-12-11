/* LifeOS app.js: hash router, tab bar, placeholder screens. */
(() => {
  'use strict';
  const { h } = UI;

  /* ---------- screens ---------- */
  function renderToday(root) {
    const date = new Intl.DateTimeFormat('en-GB', {
      timeZone: Store.TIMEZONE, weekday: 'long', day: 'numeric', month: 'long'
    }).format(new Date());

    root.append(UI.pageHeader('Today', date));

    const out = h('p', { class: 'muted', text: '' });
    const refreshCount = () => { out.textContent = 'Test records saved: ' + Store.list('selftest').length; };
    refreshCount();

    root.append(
      UI.card({ title: 'Phase 0 check (temporary)' },
        h('div', { class: 'stack' },
          h('div', { class: 'row' },
            UI.progressRing(0.65),
            h('div', { style: 'flex:1' }, h('p', { class: 'muted', text: 'Bar demo: 40%' }), UI.progressBar(0.4))),
          h('div', { class: 'btn-group' },
            UI.button('Toast', { onClick: () => UI.toast('Hello from LifeOS', { tone: 'success' }) }),
            UI.button('Celebrate', { onClick: () => UI.celebrate('Nice work') }),
            UI.button('Confirm', {
              onClick: async () => {
                const ok = await UI.confirm({ title: 'Delete test?', message: 'This is only a demo.', confirmText: 'Delete', danger: true });
                UI.toast(ok ? 'Confirmed' : 'Cancelled');
              }
            })),
          h('div', { class: 'btn-group' },
            UI.button('Save test record', {
              onClick: () => {
                const rec = Store.add('selftest', { note: 'hello', day: Store.todayKey() });
                UI.toast(rec ? 'Saved' : 'Could not save', { tone: rec ? 'success' : 'danger' });
                refreshCount();
              }
            }),
            UI.button('Clear test records', {
              onClick: () => { Store.clear('selftest'); refreshCount(); UI.toast('Cleared'); }
            })),
          out,
          h('p', { class: 'muted', text: 'Bangkok date key: ' + Store.todayKey() + ' | Sample: ' + Store.money(1234.5) + ' | Schema v' + Store.SCHEMA_VERSION }))),
      h('div', { style: 'height:12px' }),
      UI.card({}, UI.emptyState({
        title: 'Your One Thing will live here',
        message: 'The daily check-in is built in a later phase.'
      }))
    );
  }

  function placeholder(title, message) {
    return (root) => {
      root.append(UI.pageHeader(title), UI.card({}, UI.emptyState({ title: 'Coming in a later phase', message })));
    };
  }

  function renderMore(root) {
    const row = (label, href, disabled) => h(disabled ? 'div' : 'a',
      { class: 'list-row' + (disabled ? ' disabled' : ''), href: disabled ? null : href },
      h('span', { text: label }),
      h('span', { class: 'chev', text: disabled ? 'Later' : '›' }));

    root.append(
      UI.pageHeader('More'),
      UI.card({},
        h('div', { class: 'list' },
          row('Settings and backup', '#/settings', false),
          row('Habits and health', '', true),
          row('University', '', true),
          row('Focus and time', '', true),
          row('Reviews', '', true),
          row('Life and career', '', true))));
  }

  function renderSettings(root) {
    if (window.LifeOSSettings && typeof window.LifeOSSettings.render === 'function') {
      window.LifeOSSettings.render(root);
      return;
    }
    root.append(
      UI.pageHeader('Settings'),
      UI.card({}, UI.emptyState({ title: 'Export and Import arrive in Part B', message: 'Nothing to do here yet.' })),
      h('div', { style: 'height:12px' }),
      UI.button('Back to More', { onClick: () => { location.hash = '#/more'; } }));
  }

  /* ---------- router ---------- */
  const routes = {
    today:    { tab: 'today',  render: renderToday },
    quests:   { tab: 'quests', render: placeholder('Quests', 'Finish System, cooling periods and the Stuck workflow.') },
    money:    { tab: 'money',  render: placeholder('Money', 'Expenses, budgets and Safe to Spend.') },
    more:     { tab: 'more',   render: renderMore },
    settings: { tab: 'more',   render: renderSettings }
  };

  function currentRoute() {
    const name = location.hash.replace(/^#\/?/, '') || 'today';
    return routes[name] ? name : 'today';
  }

  function render() {
    const name = currentRoute();
    const view = document.getElementById('view');
    view.replaceChildren();
    routes[name].render(view);
    document.querySelectorAll('#tabbar a').forEach((a) => {
      a.classList.toggle('active', a.dataset.tab === routes[name].tab);
    });
    window.scrollTo(0, 0);
  }

  /* ---------- boot ---------- */
  Store.init();

  Store.on('corrupt', (d) => UI.toast('Data "' + d.name + '" could not be read. Nothing was overwritten.', { tone: 'danger', ms: 6000 }));
  Store.on('error', (d) => UI.toast('Storage problem: ' + d.type, { tone: 'danger', ms: 6000 }));

  window.addEventListener('hashchange', render);
  render();

  // Registers once sw.js exists (Part B). Relative path so GitHub Pages sub-folders work.
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch((err) => console.info('Service worker not active yet:', err.message));
    });
  }
})();