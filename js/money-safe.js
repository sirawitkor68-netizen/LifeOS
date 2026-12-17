/* LifeOS money-safe.js: Safe to Spend. No screens here.
   (income + debt money in - debt money out - debts due this month - bills still to pay - savings goal - spent) / days left.
   Debts can be switched off (settings.moneyDebtsInSafe). The savings goal lives in settings.moneySavings. */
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

  const debtsOn = () => Store.settings().moneyDebtsInSafe !== false;
  const setDebtsOn = (on) => (Store.saveSettings({ moneyDebtsInSafe: !!on }) ? { ok: true } : { ok: false, error: SAVE_ERROR });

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
    const on = debtsOn();
    const f = MoneyLedger.flows(ym);
    const debtIn = on ? round2(f.borrowed + f.received) : 0;
    const debtOut = on ? round2(f.lent + f.repaid) : 0;
    const debtDue = on ? MoneyLedger.dueByMonthEnd(ym, 'owe') : 0;
    const total = round2(income + debtIn);
    const left = round2(total - debtOut - debtDue - bills - savings - spent);
    const days = daysLeft(ym);
    return {
      ym, income, spent, bills, savings, left, debtIn, debtOut, debtDue, debtsOn: on,
      daysLeft: days,
      perDay: left > 0 ? Math.floor(left / days) : 0,
      used: total > 0 ? Math.min(1, (spent + bills + savings + debtOut + debtDue) / total) : 0,
      hasIncome: total > 0
    };
  }

  return { goal, setGoal, debtsOn, setDebtsOn, calc };
})();