// 財務計算：純函式，不碰 DOM，方便之後調整公式
import { quoteCache, WORK_CATS, PENSION_CATS } from './store.js';
import { incomeTax } from './catalogs.js';

export const holdingKey = (h) => `${h.market}:${String(h.ticker).trim().toUpperCase()}`;
export const usdTwd = () => quoteCache.fx.USDTWD || 32;
export const toTWD = (amount, currency) => (+amount || 0) * (currency === 'USD' ? usdTwd() : 1);

export const toMonthly = (item) =>
  item.freq === 'yearly' ? (+item.amount || 0) / 12 : (+item.amount || 0);

export function sumMonthly(list) {
  return list.reduce((t, i) => t + toMonthly(i), 0);
}

export function byCategory(list) {
  const map = {};
  list.forEach((i) => { map[i.category] = (map[i.category] || 0) + toMonthly(i); });
  return Object.entries(map)
    .map(([category, monthly]) => ({ category, monthly }))
    .sort((a, b) => b.monthly - a.monthly);
}

// 一段薪資的年薪：年薪制直接用；月薪制 = 月薪 × (12 + 年終月數)
export function salaryAnnual(row) {
  return row.mode === 'monthly' ? (+row.amount || 0) * (12 + (+row.bonusMonths || 0)) : +row.amount || 0;
}
// 這段薪資在某年是否有領（起訖年留空 = 不限）
export const salaryActive = (row, year) => (!+row.startYear || year >= +row.startYear) && (!+row.endYear || year <= +row.endYear);

export const incomeKind = (i) =>
  PENSION_CATS.includes(i.category) ? 'pension' : WORK_CATS.includes(i.category) ? 'work' : 'passive';

// ---------- 額外開支（記帳） ----------
export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function ledgerMonthTotal(ledger, month) {
  return ledger.filter((e) => String(e.date).startsWith(month)).reduce((t, e) => t + (+e.amount || 0), 0);
}

// 近 3 個月（含本月）的月平均，當作「每月額外開支」放進預估
export function ledgerMonthlyAvg(ledger) {
  const now = new Date();
  const months = [0, 1, 2].map((k) => monthKey(new Date(now.getFullYear(), now.getMonth() - k, 1)));
  const withData = months.filter((m) => ledger.some((e) => String(e.date).startsWith(m)));
  if (!withData.length) return 0;
  return withData.reduce((t, m) => t + ledgerMonthTotal(ledger, m), 0) / withData.length;
}

// 單筆持股估值（換算成 TWD）
export function valueHolding(h) {
  const q = quoteCache.quotes[holdingKey(h)];
  const fx = h.market === 'US' ? usdTwd() : 1;
  const shares = +h.shares || 0;
  const cost = +h.cost || 0;
  const price = q?.price ?? null;
  const costTWD = shares * cost * fx;
  const valueTWD = price == null ? costTWD : shares * price * fx; // 沒報價先用成本
  const dayChange = q?.price != null && q?.prevClose ? (q.price / q.prevClose - 1) * 100 : null;
  return {
    price, currency: q?.currency || (h.market === 'US' ? 'USD' : 'TWD'), name: q?.name || '',
    costTWD, valueTWD, pnlTWD: valueTWD - costTWD,
    pnlPct: costTWD ? (valueTWD / costTWD - 1) * 100 : 0,
    dayChange, live: price != null,
  };
}

// 退休推估：以「今日幣值」計算（實質報酬 = 名目報酬扣通膨）
export function project(state) {
  const p = state.profile;
  const age = +p.age, retireAge = +p.retireAge, endAge = Math.max(+p.lifeExpectancy, age + 1);
  const thisYear = new Date().getFullYear();

  // 收入
  const salaries = state.salaries || [];
  // 某年的月均薪資（多段重疊就相加）
  const salaryInYear = (year) => salaries.reduce((t, r) => t + (salaryActive(r, year) ? salaryAnnual(r) : 0), 0) / 12;
  const working = age < retireAge;
  const salary = working ? salaryInYear(thisYear) : 0;
  const kind = (k) => sumMonthly(state.incomes.filter((i) => incomeKind(i) === k));
  const sideWork = kind('work');         // 退休後停止
  const work = salary + sideWork;
  const passive = kind('passive');        // 退休後持續
  const pension = kind('pension');        // 退休後才開始
  const income = work + passive;          // 目前每月收入

  // 支出 = 固定開支 + 額外開支（記帳近 3 月平均）
  const loans = state.loans || [];
  const loanMonthly = (year) => loans.reduce((t, l) => t + (year <= (+l.endYear || 0) ? +l.monthly || 0 : 0), 0);
  const subsMonthly = sumMonthly(state.subs || []);
  // 稅務：一般稅目固定金額；綜所稅（auto）依當年薪資試算，退休沒薪資就是 0
  const taxes = state.taxes || [];
  const hasIncomeTax = taxes.some((t) => t.auto);
  const incomeTaxYear = (year, retired) => (hasIncomeTax && !retired ? incomeTax(salaryInYear(year) * 12) : 0);
  const incomeTaxNow = incomeTaxYear(thisYear, !working);
  const taxFixed = sumMonthly(taxes.filter((t) => !t.auto));
  const taxMonthly = taxFixed + incomeTaxNow / 12;
  const fixedExpense = sumMonthly(state.expenses) + subsMonthly + taxMonthly;
  const extraExpense = ledgerMonthlyAvg(state.ledger || []);
  const baseExpense = fixedExpense - incomeTaxNow / 12 + extraExpense;   // 不含貸款、所得稅的生活開銷（所得稅逐年另算）
  const loanNow = loanMonthly(thisYear);
  const expense = baseExpense + loanNow + incomeTaxNow / 12;
  const monthlyNet = income - expense;

  // 資產 = 存款帳戶 + 持股市值
  const accounts = (state.accounts || []).map((a) => ({ ...a, twd: toTWD(a.amount, a.currency) }));
  const cash = accounts.reduce((t, a) => t + a.twd, 0);
  const holdings = state.holdings.map((h) => ({ ...h, ...valueHolding(h) }));
  const invested = holdings.reduce((t, h) => t + h.valueTWD, 0);
  const netWorth = cash + invested;

  // 退休目標
  const retireSpend = +p.retireMonthlySpend > 0 ? +p.retireMonthlySpend : baseExpense; // 退休生活費不含貸款（貸款另依年限扣）
  const retireNeed = Math.max(0, retireSpend - passive - pension); // 退休後每月要靠資產提領的缺口
  const fireTarget = (retireNeed * 12) / ((+p.withdrawRate || 4) / 100);
  const real = (1 + (+p.returnRate || 0) / 100) / (1 + (+p.inflation || 0) / 100) - 1;

  // 逐年推估：每列 = 該年齡這一年的收支與年底資產
  const series = [];
  let bal = netWorth;
  let fireAge = netWorth >= fireTarget && fireTarget > 0 ? age : null;
  let depleteAge = null;
  for (let a = age; a <= endAge; a++) {
    const retired = a >= retireAge;
    const year = thisYear + (a - age);
    const yIncome = (passive + (retired ? pension : salaryInYear(year) + sideWork)) * 12;
    const yLoan = loanMonthly(year) * 12;
    const yTax = incomeTaxYear(year, retired);
    const yExpense = (retired ? retireSpend : baseExpense) * 12 + yLoan + yTax;
    const loanEnds = loans.filter((l) => +l.endYear === year).map((l) => l.name || '貸款');
    const growth = bal * real;
    const end = bal + growth + yIncome - yExpense;
    series.push({ age: a, year, retired, balance: bal, income: yIncome, expense: yExpense, loan: yLoan, tax: yTax, loanEnds, growth, end });
    if (fireAge == null && !retired && end >= fireTarget && fireTarget > 0) fireAge = a + 1;
    if (depleteAge == null && end < 0) depleteAge = a + 1;
    bal = end;
  }
  const atRetire = series.find((s) => s.age === retireAge)?.balance ?? bal;

  // 距離退休
  const yearsToRetire = Math.max(0, retireAge - age);
  const gapNow = Math.max(0, fireTarget - netWorth);           // 目前資產還差多少
  const gapAtRetire = fireTarget - atRetire;                   // 照現況存到退休，屆時還差（負數 = 超過）
  // 要在退休時剛好達標，每月需要存多少（資產與存款都以實質報酬滾）
  const n = yearsToRetire * 12;
  const rm = Math.pow(1 + real, 1 / 12) - 1;
  const fvNow = netWorth * Math.pow(1 + real, yearsToRetire);
  const need = fireTarget - fvNow;
  const monthlyRequired = n === 0 ? Math.max(0, need) : need <= 0 ? 0 : rm === 0 ? need / n : (need * rm) / (Math.pow(1 + rm, n) - 1);

  const expenseCats = byCategory(state.expenses);
  if (loanNow > 0) expenseCats.push({ category: '貸款', monthly: loanNow });
  if (subsMonthly > 0) expenseCats.push({ category: '訂閱', monthly: subsMonthly });
  if (taxMonthly > 0) expenseCats.push({ category: '稅務', monthly: taxMonthly });
  if (extraExpense > 0) expenseCats.push({ category: '額外開支', monthly: extraExpense });
  expenseCats.sort((a, b) => b.monthly - a.monthly);

  return {
    income, expense, fixedExpense, subsMonthly, taxMonthly, incomeTaxNow, extraExpense, baseExpense, loanNow, monthlyNet, salary, salaryInYear, work, passive, pension, retireNeed,
    savingsRate: income ? (monthlyNet / income) * 100 : 0,
    accounts, cash, holdings, invested, netWorth,
    retireSpend, fireTarget, realReturn: real * 100,
    series, fireAge, depleteAge, atRetire,
    yearsToRetire, gapNow, gapAtRetire, monthlyRequired,
    incomeCats: [...(salary > 0 ? [{ category: '薪資', monthly: salary }] : []), ...byCategory(state.incomes)]
      .sort((a, b) => b.monthly - a.monthly),
    expenseCats,
    // 3D 現金流：每個項目一根柱，用項目自己的顏色
    incomeBars: [
      ...(working ? salaries.filter((r) => salaryActive(r, thisYear)) : []).map((r) => ({ name: r.name || '薪資', monthly: salaryAnnual(r) / 12, color: r.color, pet: r.pet })),
      ...state.incomes.map((i) => ({ name: i.name || i.category, monthly: toMonthly(i), color: i.color, pet: i.pet })),
    ].filter((b) => b.monthly > 0).sort((a, b) => b.monthly - a.monthly),
    expenseBars: [
      ...state.expenses.map((e) => ({ name: e.name || e.category, monthly: toMonthly(e), color: e.color, pet: e.pet })),
      ...(state.subs || []).map((e) => ({ name: e.name || '訂閱', monthly: toMonthly(e), color: e.color, pet: e.pet })),
      ...taxes.map((e) => ({ name: e.name || '稅', monthly: e.auto ? incomeTaxNow / 12 : toMonthly(e), color: e.color, pet: e.pet })),
      ...loans.filter((l) => thisYear <= +l.endYear).map((l) => ({ name: l.name || '貸款', monthly: +l.monthly || 0, color: l.color, pet: l.pet })),
      ...(extraExpense > 0 ? [{ name: '額外開支', monthly: extraExpense, color: '#ff3860' }] : []),
    ].filter((b) => b.monthly > 0).sort((a, b) => b.monthly - a.monthly),
  };
}

// 格式化
// 隱私遮罩：只遮「收入／資產」相關數字（用 fmtP / fmtShortP），支出、結餘等照常顯示
export const privacy = { on: localStorage.getItem('ro-privacy') === '1' };
const MASK = '****';
export const fmt = (v) => `NT$ ${Math.round(v || 0).toLocaleString('zh-TW')}`;
export const fmtP = (v) => (privacy.on ? `NT$ ${MASK}` : fmt(v));
export const fmtShortP = (v) => (privacy.on ? MASK : fmtShort(v));
export function fmtShort(v) {
  const a = Math.abs(v || 0), s = v < 0 ? '-' : '';
  if (a >= 1e8) return `${s}${(a / 1e8).toFixed(2)} 億`;
  if (a >= 1e4) return `${s}${(a / 1e4).toFixed(a >= 1e6 ? 0 : 1)} 萬`;
  return `${s}${Math.round(a).toLocaleString('zh-TW')}`;
}
export const pct = (v) => `${v >= 0 ? '+' : ''}${(v || 0).toFixed(2)}%`;
