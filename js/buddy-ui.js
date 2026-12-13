/* LifeOS buddy-ui.js: choose-your-buddy screen and the buddy strip on Today. */
window.BuddyUI = (() => {
  'use strict';
  const { h } = UI;

  const refresh = () => LifeOSApp.refresh();
  const go = (hash) => { location.hash = hash; };
  const gap = (px) => h('div', { style: 'height:' + (px || 12) + 'px' });
  const IDS = ['cat', 'dog', 'dragon', 'blob'];

  let st = null;

  function fresh() {
    const b = Buddy.get();
    const own = !!b && !Buddy.NAMES.includes(b.name);
    return {
      species: b ? b.species : 'cat',
      name: b && !own ? b.name : Buddy.NAMES[0],      // smart default: the first name is pre-picked
      own, ownText: own ? b.name : ''
    };
  }
  const chosenName = () => (st.own ? st.ownText.trim() : st.name);

  /* ---------- screen pieces ---------- */
  function speciesButton(id) {
    const sp = Sprites.SPECIES[id];
    return h('button', {
      type: 'button', class: 'species-btn' + (st.species === id ? ' on' : ''),
      'aria-pressed': st.species === id ? 'true' : 'false',
      onClick: () => { st.species = id; refresh(); }
    }, Sprites.make({ species: id, stage: 'teen', mood: 'happy' }, 80), sp.emoji + ' ' + sp.label);
  }

  function nameBlock() {
    return h('div', { class: 'stack' },
      h('div', { class: 'btn-group' },
        Buddy.NAMES.map((n) => UI.chip(n, { active: !st.own && st.name === n, onClick: () => { st.name = n; st.own = false; refresh(); } })),
        UI.chip('✍️ Write my own', { active: st.own, onClick: () => { st.own = true; refresh(); } })),
      st.own
        ? h('input', {
            type: 'text', maxlength: 20, value: st.ownText, 'aria-label': 'My buddy name', placeholder: 'A name you like',
            onInput: (e) => { st.ownText = e.target.value; }
          })
        : null);
  }

  function previewRow(items) {
    return h('div', { class: 'preview-row' }, items.map((it) => h('div', { class: 'preview-item' },
      Sprites.make(it.opts, 64), h('span', { class: 'task-sub muted', text: it.label }))));
  }

  function statusCard(b) {
    const g = Buddy.growth();
    const m = Buddy.mood();
    return UI.card({ title: b.name, icon: '🐾' },
      h('p', { text: 'Stage: ' + g.stage.label + '  |  Finished quests: ' + g.finished }),
      h('p', { text: 'Mood: ' + m.emoji + ' ' + m.label + ' (active on ' + m.days + ' of the last 3 days)' }),
      h('p', { class: 'muted', text: Buddy.growthText() }));
  }

  /* ---------- actions ---------- */
  function save() {
    const name = chosenName();
    if (!name) { UI.toast('Pick a name, or type one.', { tone: 'danger' }); return; }
    if (!Buddy.set(st.species, name)) { UI.toast('Could not save. Check Settings for storage problems.', { tone: 'danger', ms: 5000 }); return; }
    st = null;
    UI.celebrate('Meet ' + name);
    go('#/today');
  }
  function later() { Store.saveSettings({ buddyAsked: true }); st = null; go('#/today'); }

  /* ---------- screen ---------- */
  function render(root) {
    if (!st) st = fresh();
    const b = Buddy.get();
    const stages = Buddy.STAGES.map((s) => ({ opts: { species: st.species, stage: s.id, mood: 'happy' }, label: s.label }));
    const moods = Object.entries(Buddy.MOODS).map(([id, m]) => ({ opts: { species: st.species, stage: 'teen', mood: id }, label: m.emoji + ' ' + m.label }));

    root.append(
      QX.backLink('#/today', '‹ Today'),
      UI.pageHeader(b ? 'My buddy' : 'Meet your buddy', b ? 'Say hi to ' + b.name : 'A friend who cheers you on. Never judges.'));
    if (b) root.append(statusCard(b), gap());
    root.append(
      UI.card({ title: 'Pick a friend', icon: '🐾' }, h('div', { class: 'species-grid' }, IDS.map(speciesButton))),
      gap(),
      UI.card({ title: 'Its name', icon: '🏷️' }, nameBlock()),
      gap(),
      UI.card({ title: 'How it grows', icon: '🌱' },
        previewRow(stages),
        h('p', { class: 'muted', text: 'Egg, then Baby after your 1st finished quest, Teen after your 3rd, Adult after your 6th.' }),
        gap(12),
        previewRow(moods),
        h('p', { class: 'muted', text: 'Its mood follows your last 3 days. A sleepy buddy is never sad or angry: one tiny thing wakes it up.' })),
      gap(16),
      h('div', { class: 'btn-group' },
        UI.button(b ? '✅ Save' : '✅ Choose this buddy', { variant: 'primary', onClick: save }),
        b ? null : UI.button('🤷 Decide later', { onClick: later })),
      gap(),
      b ? UI.button('Cancel', { variant: 'ghost', onClick: () => { st = null; go('#/today'); } }) : null);
  }

  /* ---------- the strip on Today: buddy, speech bubble, small island ---------- */
  function announceGrowth(b, stg) {
    const seen = Store.settings().buddyStage;
    if (seen === stg.id) return;
    Store.saveSettings({ buddyStage: stg.id });
    if (!seen) return;
    UI.toast(seen === 'egg' ? '🐣 ' + b.name + ' hatched!' : '🎉 ' + b.name + ' grew into a ' + stg.label + '!', { tone: 'success', ms: 4500 });
  }

  function strip() {
    const b = Buddy.get();
    if (!b) {
      // First time: open the choose screen once. It has a "Decide later" button.
      if (!Store.settings().buddyAsked) {
        Store.saveSettings({ buddyAsked: true });
        setTimeout(() => go('#/buddy'), 0);
      }
      return UI.card({ title: 'Your buddy', icon: '🐾' },
        h('p', { text: 'Pick a buddy to keep you company.' }),
        gap(10),
        UI.button('🐾 Choose my buddy', { variant: 'primary', onClick: () => go('#/buddy') }),
        gap(14),
        IslandUI.mini());
    }
    const stg = Buddy.stage();
    const m = Buddy.mood();
    announceGrowth(b, stg);
    return UI.card({ class: 'strip-card' },
      h('div', { class: 'strip' },
        h('button', {
          type: 'button', class: 'strip-buddy', 'aria-label': b.name + ', ' + m.label + '. Open my buddy.', onClick: () => go('#/buddy')
        },
          h('span', { class: 'ground' }, Sprites.make({ species: b.species, stage: stg.id, mood: m.id }, stg.size)),
          h('span', { class: 'buddy-name', text: b.name + ' ' + m.emoji })),
        h('div', { class: 'bubble', text: Buddy.line() })),
      gap(14),
      IslandUI.mini());
  }

  return { render, strip };
})();