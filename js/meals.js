/* LifeOS meals.js: saved meals (templates you log with one tap). No screens here.
   Collection "meals": { name, kcal, protein, fat, carbs, uses, lastUsedAt }.
   Logging a meal copies its numbers into a normal food entry, so editing or removing
   a meal never changes entries you already logged. */
window.Meals = (() => {
  'use strict';

  const COL = 'meals';
  const MAX_NAME = 40;

  // Most used first, then A to Z.
  const list = () => Store.list(COL).slice().sort((a, b) =>
    (Number(b.uses) || 0) - (Number(a.uses) || 0) || String(a.name).localeCompare(String(b.name)));

  // f: { name, kcal, protein, fat, carbs } as typed. Same rules as a food entry, plus a name.
  function parse(f) {
    const name = String(f.name || '').trim().slice(0, MAX_NAME);
    if (!name) return { ok: false, error: 'Give the meal a name.' };
    const r = Eat.parseEntry({ kcal: f.kcal, protein: f.protein, fat: f.fat, carbs: f.carbs, note: name });
    if (!r.ok) return r;
    const d = r.data;
    return { ok: true, data: { name, kcal: d.kcal, protein: d.protein, fat: d.fat, carbs: d.carbs } };
  }

  function add(f) {
    const r = parse(f);
    return r.ok ? Store.add(COL, { ...r.data, uses: 0, lastUsedAt: '' }) : null;
  }
  function update(id, f) {
    const r = parse(f);
    return r.ok ? Store.update(COL, id, r.data) : null;
  }
  const remove = (id) => Store.remove(COL, id);

  // Logs the meal as today's food entry. Returns the entry, or null.
  function log(id) {
    const m = Store.get(COL, id);
    if (!m) return null;
    const entry = Eat.add({ kcal: m.kcal, protein: m.protein, fat: m.fat, carbs: m.carbs, note: m.name });
    if (entry) Store.update(COL, id, { uses: (Number(m.uses) || 0) + 1, lastUsedAt: Store.now() });
    return entry;
  }

  return { MAX_NAME, list, parse, add, update, remove, log };
})();
