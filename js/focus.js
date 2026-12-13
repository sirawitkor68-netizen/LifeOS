/* LifeOS focus.js: focus timer data and rules. No screens here.
   The running timer is saved as an END time (settings.focusRun), so it stays correct
   when the phone sleeps, you switch apps, or the page reloads. */
window.Focus = (() => {
  'use strict';

  const COL = 'focus';
  const PRESETS = [
    { min: 25, brk: 5, label: '🍅 25 min + 5 break' },
    { min: 10, brk: 0, label: '🔟 10 min' },
    { min: 2, brk: 0, label: '⚡ 2 min start' }
  ];
  const preset = (min) => PRESETS.find((p) => p.min === min) || PRESETS[0];

  /* ---------- the running timer ---------- */
  const clear = () => Store.saveSettings({ focusRun: null });

  function run() {
    const r = Store.settings().focusRun;
    if (!r || typeof r !== 'object' || !Number.isFinite(r.endAt) || !Number.isFinite(r.startAt)) return null;
    if (Date.now() - r.endAt > 12 * 3600 * 1000) { clear(); return null; }   // very old: forget it
    return r;
  }
  const secondsLeft = (r) => Math.max(0, Math.ceil((r.endAt - Date.now()) / 1000));
  const isDone = (r) => r.endAt <= Date.now();
  const elapsedMin = (r) => Math.max(0, Math.min(r.minutes, Math.floor((Date.now() - r.startAt) / 60000)));

  // o: { kind: 'task' | 'quest' | 'text' | '', refId, title, minutes }
  function begin(o, remember) {
    const p = preset(o.minutes);
    const start = Date.now();
    const r = {
      phase: 'focus', startAt: start, endAt: start + p.min * 60000, minutes: p.min, breakMin: p.brk,
      kind: o.kind || '', refId: o.refId || '', title: o.title || 'Focus time'
    };
    const patch = remember ? { focusRun: r, lastFocus: p.min } : { focusRun: r };
    return Store.saveSettings(patch) ? r : null;
  }

  function beginBreak(r) {
    const start = Date.now();
    const x = {
      phase: 'break', startAt: start, endAt: start + r.breakMin * 60000, minutes: r.breakMin, breakMin: 0,
      again: r.minutes, kind: r.kind, refId: r.refId, title: r.title
    };
    return Store.saveSettings({ focusRun: x }) ? x : null;
  }

  /* ---------- sessions (logged minutes) ---------- */
  const sessions = () => Store.list(COL);
  const sessionsOn = (date) => sessions().filter((s) => s.date === date);
  const sum = (list) => list.reduce((n, s) => n + (Number(s.minutes) || 0), 0);
  const todayMinutes = () => sum(sessionsOn(Store.todayKey()));
  const minutesFor = (kind, id) => sum(sessions().filter((s) => s.kind === kind && s.refId === id));

  function log(r, minutes) {
    const m = Math.max(1, Math.round(minutes));
    const rec = Store.add(COL, {
      date: Store.todayKey(new Date(r.startAt)),
      startedAt: new Date(r.startAt).toISOString(),
      minutes: m, kind: r.kind, refId: r.refId, title: r.title
    });
    if (!rec) return false;
    if (r.kind === 'quest' && r.refId) {
      const q = Quests.get(r.refId);
      if (q) {
        Store.update('quests', q.id, {
          log: [...(q.log || []), { at: Store.now(), text: 'Focused ' + m + ' min' }],
          lastProgressAt: Store.now()
        });
      }
    }
    return true;
  }

  return {
    PRESETS, preset, run, clear, secondsLeft, isDone, elapsedMin, begin, beginBreak,
    sessionsOn, todayMinutes, minutesFor, log
  };
})();