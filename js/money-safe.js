/* LifeOS money-safe.js: Safe to Spend. No screens here.
   (income - bills still to pay - savings goal - spent so far) / days left this month (today included).
   The savings goal lives in settings.moneySavings. */
window.MoneySafe = (() => {
  'use strict';

  const SAVE_ERROR = 'Could not save. Check Settings for storage problems.';
  const round2 = (n) => Math.round(n * 100) / 100;

  const goal = () => {
    const n = Number(Store.settings().moneySavings);
    return n > 0 ? n : 0;
  };

  function setGoal(amount) {
    const n = round2(Number(amount) || 0);
    if (n < 0 || n > 100000000) return { ok: false, error: 'That amount is not valid.' };
    return Store.saveSettings({ moneySavings: n }) ? { ok: true } : { ok: false, error: SAVE_ERROR };
  }

  // Days left in this month, counting today (so the last day gives 1).
  function daysLeft(ym) {
    const p = ym.split('-').map(Number);
    const total = new Date(Date.UTC(p[0], p[1], 0)).getUTCDate();
    return Math.max(1, total - Number(Store.todayKey().slice(8, 10)) + 1);
  }

  function calc() {
    const ym = Money.thisMonth();
    const income = Money.sum(MoneyPlan.incomeIn(ym));
    const spent = Money.sum(Money.inMonth(ym));
    const bills = MoneyPlan.billTotals().left;
    const savings = goal();
    const left = round2(income - bills - savings - spent);
    const days = daysLeft(ym);
    return {
      ym, income, spent, bills, savings, left,
      daysLeft: days,
      perDay: left > 0 ? Math.floor(left / days) : 0,
      used: income > 0 ? Math.min(1, (spent + bills + savings) / income) : 0,
      hasIncome: income > 0
    };
  }

  return { goal, setGoal, calc };
})();