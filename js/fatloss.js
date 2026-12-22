/* LifeOS fatloss.js: fat-loss planner maths and plan storage. No screens here.
   Setting "fatloss": { active, goal, pace, startDate, startWeight, startFat }.
   Rule of thumb: 1 kg of fat is about 7,700 kcal. All numbers are estimates, not medical advice.
   Nothing here changes your calorie target until start() is called. */
window.FatLoss = (() => {
  'use strict';

  const KEY = 'fatloss';
  const KCAL_PER_KG = 7700;
  const MAX_CUT = 0.25;      // deficit never above 25% of maintenance
  const PACES = [
    { id: 'gentle', label: 'Gentle', pct: 0.4 },
    { id: 'steady', label: 'Steady', pct: 0.6 },
    { id: 'faster', label: 'Faster', pct: 0.8 }
  ];

  const today = () => Store.todayKey();
  function addDays(key, n) {
    const p = key.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
  }
  const dayDiff = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);

  // One decimal number between min and max, or null. A comma counts as a decimal point.
  function num1(v, min, max) {
    const s = String(v == null ? '' : v).trim().replace(',', '.');
    if (s === '') return null;
    const n = Number(s);
    if (!Number.isFinite(n)) return null;
    const r = Math.round(n * 10) / 10;
    return r >= min && r <= max ? r : null;
  }

  /* ---------- plan storage ---------- */
  function config() {
    const s = Store.settings()[KEY];
    const c = s && typeof s === 'object' ? s : {};
    const goal = Number(c.goal) > 0 ? Number(c.goal) : 0;
    return {
      active: !!c.active && goal > 0,
      goal,
      pace: PACES.some((p) => p.id === c.pace) ? c.pace : 'gentle',
      startDate: typeof c.startDate === 'string' ? c.startDate : '',
      startWeight: Number(c.startWeight) > 0 ? Number(c.startWeight) : 0,
      startFat: Number(c.startFat) > 0 ? Number(c.startFat) : 0
    };
  }
  // Always writes the complete object (Store merges only the top level).
  const saveConfig = (patch) => Store.saveSettings({ [KEY]: { ...config(), ...patch } });

  /* ---------- inputs ---------- */
  // f: { weight, fat, goal, pace } as typed.
  function parseInputs(f) {
    const weight = num1(f.weight, 25, 300);
    if (weight === null) return { ok: false, error: 'Enter your weight in kg, from 25 to 300.' };
    const fat = num1(f.fat, 3, 60);
    if (fat === null) return { ok: false, error: 'Enter your body fat now, from 3 to 60 %.' };
    const goal = num1(f.goal, 5, 50);
    if (goal === null) return { ok: false, error: 'Enter your goal body fat, from 5 to 50 %.' };
    if (goal > fat - 1) return { ok: false, error: 'Your goal must be at least 1 point below your body fat now.' };
    if (!PACES.some((p) => p.id === f.pace)) return { ok: false, error: 'Please pick a pace.' };
    return { ok: true, data: { weight, fat, goal, pace: f.pace } };
  }

  /* ---------- the plan ---------- */
  function compute(i) {
    const c = Eat.config();
    if (!(c.age > 0)) return { ok: false, error: 'The planner needs your profile. Tap Change target in My target, then Work out my target.' };
    if (c.age < 18) return { ok: false, error: 'We do not make fat-loss plans for under 18s. A doctor or dietitian can help.' };
    if (!c.sex || !(c.height > 0)) return { ok: false, error: 'The planner needs your profile. Tap Change target in My target, then Work out my target.' };
    const pace = PACES.find((p) => p.id === i.pace);
    if (!pace) return { ok: false, error: 'Please pick a pace.' };

    // Maintenance is recalculated from the weight you gave here. Your saved target is not touched.
    const est = Eat.estimate({ sex: c.sex, age: c.age, height: c.height, weight: i.weight, activity: c.activity });
    if (!est.ok || est.under18) return { ok: false, error: est.error || 'Please check your numbers.' };

    const lean = i.weight * (1 - i.fat / 100);
    const goalWeight = lean / (1 - i.goal / 100);
    const fatToLose = i.weight - goalWeight;

    const wantedCut = (i.weight * pace.pct / 100) * KCAL_PER_KG / 7;
    const maxCut = est.maintenance * MAX_CUT;
    const cut = Math.min(wantedCut, maxCut);
    let limited = cut < wantedCut ? 'cap' : '';
    const floor = Math.ceil((est.bmr + 0.5) / 10) * 10;   // never below resting needs
    let target = Math.round((est.maintenance - cut) / 10) * 10;
    if (target < floor) { target = floor; limited = 'bmr'; }

    const realCut = est.maintenance - target;
    if (realCut < 50) {
      return { ok: false, error: 'With these numbers your resting needs leave almost no room for a safe deficit. A doctor or dietitian can help you plan.' };
    }
    const kgWeek = realCut * 7 / KCAL_PER_KG;
    const weeks = Math.max(1, Math.ceil(fatToLose / kgWeek));
    return {
      ok: true, bmr: est.bmr, maintenance: est.maintenance, target, cut: realCut, kgWeek, weeks,
      finish: addDays(today(), weeks * 7), goalWeight, fatToLose, limited,
      lowGoal: c.sex === 'female' ? i.goal < 18 : i.goal < 10,
      long: weeks > 78,
      macros: Eat.macroDefaults(target, i.weight)
    };
  }

  // Starts the plan and sets the calorie and macro targets. Returns true if both saved.
  function start(i, res) {
    const prev = Eat.config();
    if (!Eat.saveConfig({ target: res.target, ...res.macros, source: 'plan' })) return false;
    const ok = saveConfig({ active: true, goal: i.goal, pace: i.pace, startDate: today(), startWeight: i.weight, startFat: i.fat });
    if (!ok) {
      Eat.saveConfig({ target: prev.target, protein: prev.protein, fat: prev.fat, carbs: prev.carbs, source: prev.source });
      return false;
    }
    return true;
  }
  // Stops the plan. The calorie target stays as it is.
  const stop = () => !!saveConfig({ active: false });

  /* ---------- how it is going ---------- */
  function progress() {
    const c = config();
    if (!c.active) return null;
    const last = Body.latest();
    const ft = Body.fatTrend();
    const fatNow = ft ? ft.latest.fat : 0;
    const total = c.startFat - c.goal;
    const ratio = fatNow > 0 && total > 0 ? Math.max(0, Math.min(1, (c.startFat - fatNow) / total)) : null;
    const days = c.startDate ? dayDiff(today(), c.startDate) : 0;
    return {
      c, week: Math.max(1, Math.floor(days / 7) + 1),
      weight: last ? last.weight : 0, fatNow, method: ft ? ft.method : '', ratio,
      weightMoved: last && c.startWeight ? last.weight - c.startWeight : null
    };
  }

  return { PACES, config, parseInputs, compute, start, stop, progress };
})();
