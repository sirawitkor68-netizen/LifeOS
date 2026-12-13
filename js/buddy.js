/* LifeOS buddy.js: buddy data and rules. No screens here.
   The buddy never leaves, is never harmed, and there are no points or coins. */
window.Buddy = (() => {
  'use strict';

  const NAMES = ['Mochi', 'Pixel', 'Nova', 'Biscuit', 'Sprout', 'Pudding'];
  const STAGES = [
    { id: 'egg', min: 0, label: 'Egg', size: 80 },
    { id: 'baby', min: 1, label: 'Baby', size: 64 },
    { id: 'teen', min: 3, label: 'Teen', size: 80 },
    { id: 'adult', min: 6, label: 'Adult', size: 96 }
  ];
  const MOODS = {
    excited: { emoji: '🤩', label: 'Excited' },
    happy: { emoji: '😊', label: 'Happy' },
    okay: { emoji: '🙂', label: 'Okay' },
    sleepy: { emoji: '😴', label: 'Sleepy' }
  };

  const EGG_LINES = [
    'I am still an egg. Finish a quest and I will hatch! 🥚',
    'Something is wiggling in here... finish your first quest!',
    'Warm and cozy in my egg. One finished quest and I hatch!'
  ];
  const MOOD_LINES = {
    excited: ['You are on a roll! Three days in a row! 🔥', 'Such a good rhythm. I am so happy!', 'High five! Keep it gentle and keep going. ✋'],
    happy: ['Nice rhythm lately. One small thing today?', 'Good vibes. What is a tiny step you can take?', 'I like how things are going. 🌤️'],
    okay: ['Small steps count. Ready when you are.', 'One tiny thing is enough to start. 🌱', 'No rush. I am right here with you.'],
    sleepy: ['I was napping. One tiny thing wakes me up! 😴', 'Slow days happen. Want to try 2 minutes?', 'Let us start super small today. I believe in you.']
  };

  const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

  /* ---------- the buddy itself (saved in settings) ---------- */
  function get() {
    const b = Store.settings().buddy;
    return b && b.species && b.name ? b : null;
  }
  function set(species, name) {
    const old = get();
    return Store.saveSettings({
      buddy: { species, name: String(name).trim().slice(0, 20), since: old ? old.since : Store.now() }
    });
  }

  /* ---------- growth: after your 1st, 3rd and 6th finished quest ---------- */
  const finishedCount = () => Quests.byStatus('finished').length;
  function stage() {
    const n = finishedCount();
    let s = STAGES[0];
    STAGES.forEach((x) => { if (n >= x.min) s = x; });
    return s;
  }
  function growth() {
    const n = finishedCount();
    const i = STAGES.indexOf(stage());
    const next = STAGES[i + 1];
    return { stage: STAGES[i], finished: n, next: next ? { label: next.label, need: next.min - n } : null };
  }
  function growthText() {
    const g = growth();
    if (!g.next) return 'Fully grown! 🌟';
    if (g.stage.id === 'egg') return 'Finish your first quest and it hatches! 🐣';
    return 'Finish ' + g.next.need + ' more quest' + (g.next.need === 1 ? '' : 's') + ' to grow into a ' + g.next.label + '.';
  }

  /* ---------- mood: from the last 3 days ---------- */
  function activityOn(date) {
    const on = (iso) => !!iso && Store.todayKey(new Date(iso)) === date;
    let n = 0;
    Tasks.all().forEach((t) => { if (on(t.doneAt)) n += 1; });
    n += Focus.sessionsOn(date).length;
    Quests.all().forEach((q) => (q.log || []).forEach((l) => { if (on(l.at) && !/^Stuck/.test(l.text)) n += 1; }));
    const d = Days.forDate(date);
    if (d && d.checkin) n += 1;
    return n;
  }
  function mood() {
    const t = Store.todayKey();
    const counts = [t, Quests.addDays(t, -1), Quests.addDays(t, -2)].map(activityOn);
    const days = counts.filter((n) => n > 0).length;
    const id = days >= 3 ? 'excited' : days === 2 ? 'happy' : days === 1 ? 'okay' : 'sleepy';
    return { id, days, today: counts[0], ...MOODS[id] };
  }

  /* ---------- what it says ---------- */
  function pick(list) {
    let n = Days.hour();
    for (const ch of Store.todayKey()) n += ch.charCodeAt(0);
    return list[n % list.length];
  }

  function line() {
    const run = Focus.run();
    if (run) return Focus.isDone(run) ? 'Your timer finished! Open it and log it? 🎉' : 'Focus time! I am right here with you. ⏱️';
    if (Days.shouldOfferPlan()) return "Morning! Pick today's Main Quest?";
    if (Days.checkinDue() && !Days.checkin()) return 'Evening! How about a quick check-in? 🌙';

    const c = [];
    const m = Days.mainItem();
    if (m && m.done) c.push('Main Quest done! I am proud of you. 🎉');
    else if (m) c.push('Your Main Quest is ready. Just 10 minutes?');
    else c.push('No Main Quest yet? One small thing is plenty.');
    const admin = Tasks.all().find((t) => t.status !== 'done' && t.type === 'admin');
    if (admin) c.push('Want to start "' + short(admin.title, 24) + '" for just 2 minutes?');
    if (Tasks.groups().overdue.length) c.push('Some things are waiting. No rush: pick the smallest one?');
    c.push(...(stage().id === 'egg' ? EGG_LINES : MOOD_LINES[mood().id]));
    return pick(c);
  }

  return { NAMES, STAGES, MOODS, get, set, stage, growth, growthText, activityOn, mood, line };
})();