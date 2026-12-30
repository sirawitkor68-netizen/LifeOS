/* LifeOS meds.js: medicines and vitamins. No screens here.
   The list lives in setting "medList": [{ id, name, dose, slot, time, days, since }].
   days = weekday numbers (0 = Sunday ... 6 = Saturday). since = the day the item was added.
   Ticks live in collection "medlog": one record per date { date, taken: [ids] }.
   An item counts on a day when that day is on or after "since" and its weekday is in "days". */
window.Meds = (() => {
  'use strict';

  const COL = 'medlog';
  const MAX = 30;
  const SAVE_ERROR = 'Could not save. Check Settings for storage problems.';
  const SLOTS = [
    { id: 'morning', label: 'Morning', icon: '🌅', time: '08:00' },
    { id: 'afternoon', label: 'Afternoon', icon: '☀️', time: '12:00' },
    { id: 'evening', label: 'Evening', icon: '🌇', time: '19:00' },
    { id: 'night', label: 'Night', icon: '🌙', time: '22:00' }
  ];
  const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const ORDER = [1, 2, 3, 4, 5, 6, 0];   // Monday first
  const fail = (error) => ({ ok: false, error });

  const today = () => Store.todayKey();
  const validTime = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  const validDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const slotOf = (id) => SLOTS.find((s) => s.id === id) || SLOTS[0];
  const weekday = (date) => new Date(date + 'T12:00:00Z').getUTCDay();

  function cleanDays(d) {
    const set = new Set((Array.isArray(d) ? d : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6));
    return ORDER.filter((n) => set.has(n));
  }
  function daysText(days) {
    const d = cleanDays(days);
    if (d.length === 7) return 'Every day';
    return d.map((n) => NAMES[n]).join(', ');
  }

  /* ---------- the list ---------- */
  function all() {
    const s = Store.settings().medList;
    if (!Array.isArray(s)) return [];
    return s.filter((x) => x && typeof x.id === 'string' && x.id && typeof x.name === 'string' && x.name.trim()).map((x) => {
      const days = cleanDays(x.days);
      return {
        id: x.id, name: String(x.name).trim().slice(0, 30), dose: String(x.dose || '').slice(0, 20),
        slot: slotOf(x.slot).id, time: validTime(x.time) ? x.time : '',
        days: days.length ? days : ORDER.slice(), since: validDay(x.since) ? x.since : '0000-00-00'
      };
    });
  }
  const get = (id) => all().find((x) => x.id === id) || null;
  const save = (arr) => (Store.saveSettings({ medList: arr }) ? { ok: true } : fail(SAVE_ERROR));

  function clean(f) {
    const name = String(f.name || '').trim().slice(0, 30);
    if (!name) return fail('Give it a name.');
    const days = cleanDays(f.days);
    if (!days.length) return fail('Pick at least one day.');
    const time = f.time ? String(f.time) : '';
    if (time && !validTime(time)) return fail('That time is not valid.');
    return { ok: true, data: { name, dose: String(f.dose || '').trim().slice(0, 20), slot: slotOf(f.slot).id, time, days } };
  }
  function add(f) {
    const c = clean(f);
    if (!c.ok) return c;
    const cur = all();
    if (cur.length >= MAX) return fail('That is plenty (' + MAX + '). Delete one first.');
    return save([...cur, { id: 'm-' + Store.uid().slice(0, 8), ...c.data, since: today() }]);
  }
  function update(id, f) {
    const cur = all();
    const i = cur.findIndex((x) => x.id === id);
    if (i < 0) return fail('Not found.');
    const c = clean(f);
    if (!c.ok) return c;
    cur[i] = { ...cur[i], ...c.data };
    return save(cur);
  }
  function remove(id) {
    const cur = all();
    if (!cur.some((x) => x.id === id)) return fail('Not found.');
    return save(cur.filter((x) => x.id !== id));
  }

  /* ---------- a day ---------- */
  const sortKey = (x) => slotOf(x.slot).id + '|' + (x.time || slotOf(x.slot).time) + '|' + x.name.toLowerCase();
  const slotIndex = (x) => SLOTS.findIndex((s) => s.id === x.slot);
  function sortItems(list) {
    return list.slice().sort((a, b) => slotIndex(a) - slotIndex(b)
      || (a.time || slotOf(a.slot).time).localeCompare(b.time || slotOf(b.slot).time)
      || a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  }

  function scheduledOn(date) {
    if (!validDay(date)) return [];
    const wd = weekday(date);
    return sortItems(all().filter((x) => x.since <= date && x.days.includes(wd)));
  }

  /* ---------- ticks ---------- */
  const forDate = (date) => Store.list(COL).find((r) => r.date === date) || null;
  const takenIds = (date) => { const r = forDate(date); return r && Array.isArray(r.taken) ? r.taken.filter((x) => typeof x === 'string') : []; };
  const isTaken = (id, date) => takenIds(date).includes(id);

  // Ticks or un-ticks one item on one day. Returns the record, or null if it could not save.
  function toggle(id, date) {
    if (!get(id)) return null;
    if (!validDay(date) || date > today()) return null;
    const rec = forDate(date);
    const cur = takenIds(date);
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    if (rec) return Store.update(COL, rec.id, { taken: next });
    return Store.add(COL, { date, taken: next });
  }

  // For Today (and the pop-ups later): what is scheduled, and what is still to take.
  function listFor(date) {
    const got = takenIds(date);
    return scheduledOn(date).map((x) => ({ ...x, taken: got.includes(x.id) }));
  }
  const todayList = () => listFor(today());
  const leftToday = () => todayList().filter((x) => !x.taken);

  return {
    SLOTS, NAMES, ORDER, MAX, slotOf, daysText, validTime,
    all, get, add, update, remove, scheduledOn, sortItems,
    takenIds, isTaken, toggle, listFor, todayList, leftToday, today
  };
})();
