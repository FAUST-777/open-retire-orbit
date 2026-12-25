// 向自己的 /api/quote 抓報價（伺服器端代抓 Yahoo，避開 CORS）
import { state, saveQuotes } from './store.js';
import { holdingKey } from './calc.js';

export async function refreshQuotes() {
  const keys = [...new Set(state.holdings.filter((h) => h.ticker).map(holdingKey))];
  const r = await fetch(`/api/quote?symbols=${encodeURIComponent(keys.join(','))}`);
  if (!r.ok) throw new Error(`報價 API 錯誤 ${r.status}`);
  const data = await r.json();
  saveQuotes(data);
  const missing = keys.filter((k) => !data.quotes[k]);
  return { count: keys.length - missing.length, missing };
}
