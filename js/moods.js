/* LifeOS moods.js: your moods, and the mood and diary log. No screens here.
   The moods live in setting "moodList": [{ id, name, color "#RRGGBB", face }]. Until you edit it, 5 starting moods are used.
   The log lives in collection "moodlog": one record per date { date, moodId, diary }.
   Old check-ins had a 1 to 5 mood number. Those days still show, mapped to Sad, Tired, Calm, Happy, Happy. */
window.Moods = (() => {
  'use strict';

  const COL = 'moodlog';
  const MAX = 16;
  const SAVE_ERROR = 'Could not save. Check Settings for storage problems.';
  const FACES = [
    ['smile', 'Smile'], ['joy', 'Big smile'], ['calm', 'Calm'], ['meh', 'Meh'],
    ['sad', 'Sad'], ['tired', 'Sleepy'], ['worried', 'Worried'], ['angry', 'Grumpy']
  ];
  const COLORS = ['#FFD23F', '#FF9A3D', '#FF6B6B', '#FF8FB5', '#B28CFF', '#B9A6E8',
    '#6FA8FF', '#4FD6E0', '#7ED9A0', '#A8D84E', '#D9C7A3', '#9AA3B5'];
  const DEFAULTS = [
    { id: 'happy', name: 'Happy', color: '#FFD23F', face: 'smile' },
    { id: 'calm', name: 'Calm', color: '#7ED9A0', face: 'calm' },
    { id: 'sad', name: 'Sad', color: '#6FA8FF', face: 'sad' },
    { id: 'tired', name: 'Tired', color: '#B9A6E8', face: 'tired' },
    { id: 'angry', name: 'Angry', color: '#FF6B6B', face: 'angry' }
  ];
  const LEGACY = { 1: 'sad', 2: 'tired', 3: 'calm', 4: 'happy', 5: 'happy' };

  const fail = (error) => ({ ok: false, error });
  const validDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const validColor = (s) => typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s);
  const faceOk = (id) => FACES.some((f) => f[0] === id);

  /* ---------- the moods ---------- */
  function all() {
    const s = Store.settings().moodList;
    if (!Array.isArray(s)) return DEFAULTS.map((x) => ({ ...x }));
    return s.filter((x) => x && typeof x.id === 'string' && x.id && typeof x.name === 'string' && x.name.trim() && validColor(x.color))
      .map((x) => ({ id: x.id, name: String(x.name).trim().slice(0, 16), color: x.color, face: faceOk(x.face) ? x.face : 'smile' }));
  }
  const byId = (id) => all().find((x) => x.id === id)
    || { id: String(id || ''), name: 'Removed mood', color: '#9AA3B5', face: 'meh', removed: true };
  const save = (arr) => (Store.saveSettings({ moodList: arr }) ? { ok: true } : fail(SAVE_ERROR));

  function clean(f, selfId) {
    const name = String(f.name || '').trim().slice(0, 16);
    if (!name) return fail('Give the mood a name.');
    if (all().some((x) => x.id !== selfId && x.name.toLowerCase() === name.toLowerCase())) return fail('You already have a mood called ' + name + '.');
    if (!validColor(f.color)) return fail('Pick a colour.');
    if (!faceOk(f.face)) return fail('Pick a face.');
    return { ok: true, data: { name, color: String(f.color).toUpperCase(), face: f.face } };
  }
  function add(f) {
    const c = clean(f, '');
    if (!c.ok) return c;
    const cur = all();
    if (cur.length >= MAX) return fail('That is plenty of moods (' + MAX + '). Delete one first.');
    return save([...cur, { id: 'md-' + Store.uid().slice(0, 8), ...c.data }]);
  }
  function update(id, f) {
    const cur = all();
    const i = cur.findIndex((x) => x.id === id);
    if (i < 0) return fail('Mood not found.');
    const c = clean(f, id);
    if (!c.ok) return c;
    cur[i] = { ...cur[i], ...c.data };
    return save(cur);
  }
  function remove(id) {
    const cur = all();
    if (!cur.some((x) => x.id === id)) return fail('Mood not found.');
    if (cur.length <= 1) return fail('Keep at least one mood.');
    return save(cur.filter((x) => x.id !== id));
  }

  /* ---------- the log ---------- */
  const entries = () => Store.list(COL).filter((r) => r && validDay(r.date));
  const entry = (date) => entries().find((r) => r.date === date) || null;

  // Returns a function: date -> { moodId, diary, legacy }. Reads the data once.
  function snapshot() {
    const ids = new Set(all().map((x) => x.id));
    const ent = new Map();
    entries().forEach((r) => { if (!ent.has(r.date)) ent.set(r.date, r); });
    const legacy = new Map();
    Store.list('days').forEach((d) => {
      if (d && d.date && d.checkin && LEGACY[Number(d.checkin.mood)]) legacy.set(d.date, LEGACY[Number(d.checkin.mood)]);
    });
    return (date) => {
      const e = ent.get(date);
      let id = e && e.moodId ? e.moodId : '';
      let old = false;
      if (!id) {
        const l = legacy.get(date);
        if (l && ids.has(l)) { id = l; old = true; }
      }
      return { moodId: id, diary: e && e.diary ? String(e.diary) : '', legacy: old };
    };
  }
  const info = (date) => snapshot()(date);

  // f: { moodId, diary }. Empty mood and empty diary remove the day's record.
  function setEntry(date, f) {
    if (!validDay(date)) return fail('That date is not valid.');
    if (date > Store.todayKey()) return fail('That date is in the future.');
    const moodId = String(f.moodId || '');
    const diary = String(f.diary || '').trim().slice(0, 3000);
    const cur = entry(date);
    if (moodId && !all().some((x) => x.id === moodId) && !(cur && cur.moodId === moodId)) return fail('That mood is not on your list.');
    if (!moodId && !diary) {
      if (cur && !Store.remove(COL, cur.id)) return fail(SAVE_ERROR);
      return { ok: true };
    }
    const data = { date, moodId, diary };
    const rec = cur ? Store.update(COL, cur.id, data) : Store.add(COL, data);
    return rec ? { ok: true } : fail(SAVE_ERROR);
  }

  // One month for the calendar. lead = empty cells before day 1 (Monday first).
  function month(ym) {
    const look = snapshot();
    const p = ym.split('-').map(Number);
    const n = new Date(Date.UTC(p[0], p[1], 0)).getUTCDate();
    const lead = (new Date(Date.UTC(p[0], p[1] - 1, 1)).getUTCDay() + 6) % 7;
    const days = [];
    for (let i = 1; i <= n; i++) {
      const date = ym + '-' + String(i).padStart(2, '0');
      days.push({ date, n: i, ...look(date) });
    }
    const tally = new Map();
    days.forEach((d) => { if (d.moodId) tally.set(d.moodId, (tally.get(d.moodId) || 0) + 1); });
    const counts = [...tally.entries()].map(([id, count]) => ({ mood: byId(id), count })).sort((a, b) => b.count - a.count);
    return { lead, days, counts, moodDays: days.filter((d) => d.moodId).length, diaryDays: days.filter((d) => d.diary).length };
  }

  const recentDiary = (limit) => entries().filter((r) => r.diary && String(r.diary).trim())
    .sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, limit || 10);

  return {
    FACES, COLORS, MAX, all, byId, add, update, remove,
    entry, info, setEntry, month, recentDiary,
    idFor: (date) => info(date).moodId
  };
})();
