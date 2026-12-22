/* LifeOS eat.js: food log and target maths. No screens here.
   Collection "food": one record per entry { date, kcal, protein, fat, carbs, note } (grams).
   Setting "eat": { sex, age, height, weight, activity, bmr, maintenance, target, protein, fat, carbs, source }.
   Targets are estimates, not medical advice. */
window.Eat = (() => {
  'use strict';

  const COL = 'food';
  const DEFAULTS = {
    sex: '', age: 0, height: 0, weight: 0, activity: 'light',
    bmr: 0, maintenance: 0, target: 0, protein: 0, fat: 0, carbs: 0, source: ''
  };
  // Mifflin-St Jeor: 10 x kg + 6.25 x cm - 5 x age + k
  const SEX = [
    { id: 'male', label: 'Male', k: 5 },
    { id: 'female', label: 'Female', k: -161 },
    { id: 'avg', label: 'Prefer not to say (average)', k: -78 }
  ];
  const ACTIVITY = [
    { id: 'sitting', label: 'Mostly sitting', factor: 1.2 },
    { id: 'light', label: 'Light: walks or 1 to 3 workouts a week', factor: 1.375 },
    { id: 'moderate', label: 'Moderate: 3 to 5 workouts a week', factor: 1.55 },
    { id: 'active', label: 'Very active: hard training most days', factor: 1.725 }
  ];
  const MAX_ENTRY = 3000;
  const MAX_G = 500;
  const MIN_TARGET = 800;
  const MAX_TARGET = 6000;

  const today = () => Store.todayKey();
  const fmt = (n) => new Intl.NumberFormat('en-US').format(Math.round(Number(n) || 0));

  function addDays(key, n) {
    const p = key.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
  }

  // Whole number between min and max, or null.
  function whole(v, min, max) {
    const s = String(v == null ? '' : v).trim();
    const n = Number(s);
    if (s === '' || !Number.isFinite(n)) return null;
    const r = Math.round(n);
    return r >= min && r <= max ? r : null;
  }
  const parseTarget = (v) => whole(v, MIN_TARGET, MAX_TARGET);
  // Grams: blank means 0. Returns null if the text is not a valid amount.
  function grams(v) {
    if (String(v == null ? '' : v).trim() === '') return 0;
    return whole(v, 0, MAX_G);
  }

  // Time an entry was added, in Bangkok time, as "HH:MM"
  function timeOf(rec) {
    const d = new Date(rec && rec.createdAt);
    if (Number.isNaN(d.getTime())) return '';
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: Store.TIMEZONE, hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(d);
    const get = (t) => (parts.find((p) => p.type === t) || {}).value || '0';
    return String(Number(get('hour')) % 24).padStart(2, '0') + ':' + String(Number(get('minute'))).padStart(2, '0');
  }

  /* ---------- settings ---------- */
  function config() {
    const s = Store.settings().eat;
    const c = { ...DEFAULTS, ...(s && typeof s === 'object' ? s : {}) };
    ['age', 'height', 'weight', 'bmr', 'maintenance', 'target', 'protein', 'fat', 'carbs'].forEach((k) => {
      const n = Number(c[k]);
      c[k] = Number.isFinite(n) && n > 0 ? n : 0;
    });
    if (!ACTIVITY.some((a) => a.id === c.activity)) c.activity = DEFAULTS.activity;
    if (!SEX.some((x) => x.id === c.sex)) c.sex = '';
    return c;
  }
  // Always writes the complete object (Store merges only the top level).
  const saveConfig = (patch) => Store.saveSettings({ eat: { ...config(), ...patch } });

  /* ---------- the estimate ---------- */
  // p: { sex, age, height, weight, activity }
  function estimate(p) {
    const age = Number(p.age);
    const height = Number(p.height);
    const weight = Number(p.weight);
    if (!(age >= 10 && age <= 100)) return { ok: false, error: 'Please check your age.' };
    if (!(height >= 100 && height <= 230)) return { ok: false, error: 'Please check your height (in cm).' };
    if (!(weight >= 25 && weight <= 300)) return { ok: false, error: 'Please check your weight (in kg).' };
    const act = ACTIVITY.find((a) => a.id === p.activity);
    if (!act) return { ok: false, error: 'Please pick an activity level.' };
    if (age < 18) return { ok: true, under18: true };
    const sex = SEX.find((s) => s.id === p.sex);
    if (!sex) return { ok: false, error: 'Please pick one of the sex options.' };

    const bmrRaw = 10 * weight + 6.25 * height - 5 * age + sex.k;
    if (bmrRaw < MIN_TARGET || bmrRaw > 3500) {
      return { ok: false, error: 'These numbers give an unusual result. Please check them.' };
    }
    const maintenance = Math.round(bmrRaw * act.factor);
    const raw = maintenance - 400;
    const floor = Math.ceil(bmrRaw / 10) * 10;
    const suggested = Math.max(Math.round(raw / 10) * 10, floor);
    return { ok: true, under18: false, bmr: Math.round(bmrRaw), maintenance, suggested, floored: raw < bmrRaw };
  }

  // Starting macros for a calorie target: protein 1.8 g/kg, fat 25% of calories, carbs the rest.
  function macroDefaults(kcal, weight) {
    const protein = weight > 0 ? Math.round((1.8 * weight) / 5) * 5 : 0;
    const fat = Math.round((kcal * 0.25) / 9);
    const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
    return { protein, fat, carbs };
  }

  /* ---------- log ---------- */
  // f: { kcal, protein, fat, carbs, note } as typed. Blank kcal is worked out from the macros.
  function parseEntry(f) {
    const p = grams(f.protein);
    const fa = grams(f.fat);
    const c = grams(f.carbs);
    if (p === null || fa === null || c === null) {
      return { ok: false, error: 'Grams must be whole numbers from 0 to ' + MAX_G + '.' };
    }
    const blank = String(f.kcal == null ? '' : f.kcal).trim() === '';
    let kcal;
    if (blank) {
      kcal = Math.round(p * 4 + c * 4 + fa * 9);
      if (kcal < 1) return { ok: false, error: 'Enter calories, or fill in protein, fat or carbs.' };
    } else {
      kcal = whole(f.kcal, 1, MAX_ENTRY);
    }
    if (kcal === null || kcal > MAX_ENTRY) return { ok: false, error: 'Calories must be a number from 1 to ' + MAX_ENTRY + '.' };
    return { ok: true, data: { kcal, protein: p, fat: fa, carbs: c, note: String(f.note || '').trim().slice(0, 60) } };
  }

  const entries = (date) => Store.list(COL)
    .filter((r) => r.date === date)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  function totals(date) {
    const t = { kcal: 0, protein: 0, fat: 0, carbs: 0 };
    entries(date).forEach((r) => {
      t.kcal += Number(r.kcal) || 0; t.protein += Number(r.protein) || 0;
      t.fat += Number(r.fat) || 0; t.carbs += Number(r.carbs) || 0;
    });
    return t;
  }

  function add(f) {
    const r = parseEntry(f);
    return r.ok ? Store.add(COL, { date: today(), ...r.data }) : null;
  }
  function update(id, f) {
    const r = parseEntry(f);
    return r.ok ? Store.update(COL, id, r.data) : null;
  }
  const remove = (id) => Store.remove(COL, id);

  /* ---------- how today looks against the target ---------- */
  // none: no target. over: past it. close: within 100 kcal. ok: plenty left.
  function status(total, target) {
    if (!(target > 0)) return { id: 'none' };
    const left = target - total;
    if (left < 0) return { id: 'over', over: -left };
    if (total > 0 && left <= 100) return { id: 'close', left };
    return { id: 'ok', left };
  }

  // Average kcal over the logged days in the 7 days BEFORE today (today is not finished yet).
  function recentAverage() {
    const sums = new Map();
    Store.list(COL).forEach((r) => sums.set(r.date, (sums.get(r.date) || 0) + (Number(r.kcal) || 0)));
    let n = 0;
    let sum = 0;
    for (let i = 1; i <= 7; i++) {
      const v = sums.get(addDays(today(), -i));
      if (v) { n += 1; sum += v; }
    }
    return n ? { avg: Math.round(sum / n), days: n } : null;
  }

  return {
    SEX, ACTIVITY, MAX_ENTRY, MAX_G, MIN_TARGET, MAX_TARGET,
    today, fmt, parseTarget, grams, timeOf,
    config, saveConfig, estimate, macroDefaults,
    parseEntry, entries, totals, add, update, remove, status, recentAverage
  };
})();
