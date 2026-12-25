// 狀態管理：全部存在瀏覽器 localStorage（每個人用自己的裝置，資料不上傳）
const KEY = 'retire-orbit:v1';
const QKEY = 'retire-orbit:quotes';

// 收入類別的退休規則：工作收入退休後停止、被動收入持續、年金退休後才開始
export const INCOME_CATS = ['股息', '租金', '年金/退休金', '其他'];
export const WORK_CATS = ['薪資', '獎金', '副業', '兼職'];   // 含舊版類別
export const PENSION_CATS = ['年金/退休金'];
export const EXPENSE_CATS = ['居住', '飲食', '交通', '保險', '娛樂', '孝親', '貸款', '訂閱', '稅務', '其他'];
// 項目顏色：新項目依序取色，使用者可自己改
export const COLORS = ['#00f0ff', '#ff2bd6', '#39ff14', '#ffb800', '#8a5cff', '#00ffa3', '#ff7a00', '#4d7cff', '#ff3860', '#f5f5f5'];
export const DEFAULT_COLOR = {
  salaries: (i) => ['#39ff14', '#00ffa3', '#b6ff3b', '#00f0ff'][i % 4],
  taxes: (i) => ['#ffb800', '#ff7a00', '#8a5cff', '#ff3860'][i % 4],
  incomes: (i) => ['#39ff14', '#00ffa3', '#00f0ff', '#4d7cff'][i % 4],
  expenses: (i) => ['#ff2bd6', '#ff3860', '#ff7a00', '#8a5cff', '#ffb800'][i % 5],
  loans: (i) => ['#ffb800', '#ff7a00', '#ff3860'][i % 3],
  subs: (i) => ['#ff2bd6', '#8a5cff', '#00f0ff', '#ffb800', '#00ffa3'][i % 5],
  accounts: (i) => ['#39ff14', '#00ffa3', '#b6ff3b'][i % 3],
  holdings: (i, h) => (h.market === 'US' ? '#00f0ff' : '#ff2bd6'),
};
export const LEDGER_CATS = ['餐飲', '購物', '交通', '娛樂', '旅遊', '醫療', '人情', '學習', '居家', '其他'];
export const FREQS = [
  { value: 'monthly', label: '每月' },
  { value: 'yearly', label: '每年' },
];

export const uid = () => Math.random().toString(36).slice(2, 10);

export function emptyState() {
  return {
    version: 1,
    profile: {
      name: '',
      age: 30, retireAge: 60, lifeExpectancy: 90,
      returnRate: 6,        // 年化報酬 %
      inflation: 2,         // 通膨 %
      withdrawRate: 4,      // 提領率 %
      retireMonthlySpend: 0 // 退休後每月花費（0 = 沿用目前支出）
    },
    // 薪資（可多段，例：2026–2029 現職、2030 起換工作）
    // { name, startYear, endYear（0 = 不限，退休前停）, mode: annual 年薪 | monthly 月薪, amount, bonusMonths }
    salaries: [],
    taxes: [],      // 稅務：{ taxId, name, amount, freq, auto }（auto = 綜所稅依當年薪資試算）
    accounts: [],   // 存款帳戶：{ name, currency: TWD|USD, amount }
    incomes: [],
    expenses: [],   // 固定開支
    loans: [],      // 貸款：{ name, monthly, endYear }，endYear 那年繳完後不再扣款
    subs: [],       // 訂閱：{ subId, name, amount, freq }（subId 對應 subscriptions.js）
    ledger: [],     // 額外開支（記帳）：{ date, name, category, amount }
    holdings: [],
  };
}

export function sampleState() {
  const s = emptyState();
  s.accounts = [
    { id: uid(), name: '範例銀行 活存', currency: 'TWD', amount: 300000 },
    { id: uid(), name: '範例銀行 定存', currency: 'TWD', amount: 200000 },
    { id: uid(), name: 'Firstrade 交割戶', currency: 'USD', amount: 1500 },
  ];
  const ym = new Date().toISOString().slice(0, 7);
  s.ledger = [
    { id: uid(), date: `${ym}-03`, name: '朋友聚餐', category: '餐飲', amount: 1200 },
    { id: uid(), date: `${ym}-08`, name: '買外套', category: '購物', amount: 2980 },
    { id: uid(), date: `${ym}-12`, name: '看電影', category: '娛樂', amount: 640 },
  ];
  const y = new Date().getFullYear();
  s.salaries = [
    { id: uid(), name: '現在的公司', startYear: y, endYear: y + 3, mode: 'monthly', amount: 50000, bonusMonths: 2, pet: { species: 'cat', st: 'std', cid: 'orange', pat: 'tabby' } },
    { id: uid(), name: '換工作後', startYear: y + 4, endYear: 0, mode: 'annual', amount: 1000000, bonusMonths: 0 },
  ];
  s.taxes = [
    { id: uid(), taxId: 'income-tax', name: '綜所稅（自動試算）', amount: 0, freq: 'yearly', auto: true },
    { id: uid(), taxId: 'lic-car-1800', name: '汽車牌照稅 1201–1800cc', amount: 7120, freq: 'yearly' },
    { id: uid(), taxId: 'fuel-car-1800', name: '汽車燃料費 1201–1800cc', amount: 4800, freq: 'yearly' },
  ];
  s.loans = [{ id: uid(), name: '房貸', monthly: 20000, endYear: new Date().getFullYear() + 25 }];
  s.subs = [
    { id: uid(), subId: 'netflix-std', name: 'Netflix 標準', amount: 380, freq: 'monthly' },
    { id: uid(), subId: 'spotify-individual', name: 'Spotify 個人', amount: 168, freq: 'monthly' },
    { id: uid(), subId: 'chatgpt-plus', name: 'ChatGPT Plus', amount: 690, freq: 'monthly' },
  ];
  s.incomes = [
    { id: uid(), name: '股票股息', category: '股息', amount: 15000, freq: 'yearly' },
  ];
  s.expenses = [
    { id: uid(), name: '房租', category: '居住', amount: 15000, freq: 'monthly' },
    { id: uid(), name: '餐費', category: '飲食', amount: 12000, freq: 'monthly' },
    { id: uid(), name: '交通', category: '交通', amount: 3000, freq: 'monthly' },
    { id: uid(), name: '保險', category: '保險', amount: 30000, freq: 'yearly' },
  ];
  s.holdings = [
    { id: uid(), market: 'US', ticker: 'VOO', shares: 10, cost: 450, pet: { species: 'dog', st: 'shiba', cid: 'tan', pat: 'solid' } },
    { id: uid(), market: 'TW', ticker: '0050', shares: 1000, cost: 60 },
    { id: uid(), market: 'TW', ticker: '2330', shares: 100, cost: 600 },
  ];
  return s;
}

function merge(next) {
  const base = emptyState();
  const out = { ...base, ...next, profile: { ...base.profile, ...(next.profile || {}) } };
  // 舊版單一「本業薪資」→ 轉成一段薪資
  const old = next.salary;
  if (old && !out.salaries.length) {
    const amount = old.mode === 'monthly' ? +old.monthly || 0 : +old.annual || 0;
    if (amount) out.salaries = [{ id: uid(), name: '薪資', startYear: 0, endYear: +old.endYear || 0, mode: old.mode || 'annual', amount, bonusMonths: +old.bonusMonths || 0, color: old.color, pet: old.pet }];
  }
  delete out.salary;
  // 舊版其他收入裡的工作類（副業、兼職…）也併進薪資
  const work = (out.incomes || []).filter((i) => WORK_CATS.includes(i.category));
  if (work.length) {
    out.incomes = out.incomes.filter((i) => !work.includes(i));
    work.forEach((i) => out.salaries.push({ id: i.id || uid(), name: i.name || i.category, startYear: 0, endYear: 0, mode: i.freq === 'yearly' ? 'annual' : 'monthly', amount: +i.amount || 0, bonusMonths: 0, color: i.color, pet: i.pet }));
  }
  // 舊版只有單一「現金」欄位 → 轉成一個存款帳戶
  if (+out.profile.cash > 0 && !out.accounts.length) {
    out.accounts = [{ id: uid(), name: '現金／存款', currency: 'TWD', amount: +out.profile.cash }];
  }
  delete out.profile.cash;
  // 沒有顏色的舊項目補上預設色
  Object.keys(DEFAULT_COLOR).forEach((k) => (out[k] || []).forEach((row, i) => { if (!row.color) row.color = DEFAULT_COLOR[k](i, row); }));
  return out;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return merge(JSON.parse(raw));
  } catch { /* 壞資料就重來 */ }
  return emptyState();
}

export const state = load();
export const needsOnboarding = () => !state.profile.name;

export function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function replaceState(next) {
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, merge(next));
  save();
}

// 報價快取（離線時也能顯示上次價格）
export const quoteCache = (() => {
  try { return JSON.parse(localStorage.getItem(QKEY)) || { quotes: {}, fx: {}, time: 0 }; }
  catch { return { quotes: {}, fx: {}, time: 0 }; }
})();

export function saveQuotes(data) {
  Object.assign(quoteCache.quotes, data.quotes);
  if (data.fx?.USDTWD) quoteCache.fx = data.fx;
  quoteCache.time = data.time;
  localStorage.setItem(QKEY, JSON.stringify(quoteCache));
}
