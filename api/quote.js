// Vercel Serverless Function：/api/quote?symbols=US:VOO,TW:2330
// 從 Yahoo Finance chart API 取即時（延遲）報價，並附上 USD/TWD 匯率。免金鑰。

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';
const MAX_SYMBOLS = 60;

async function chart(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!r.ok) return null;
    const j = await r.json();
    const m = j?.chart?.result?.[0]?.meta;
    if (!m || m.regularMarketPrice == null) return null;
    return {
      symbol: m.symbol,
      name: m.shortName || m.longName || m.symbol,
      price: m.regularMarketPrice,
      prevClose: m.chartPreviousClose ?? m.previousClose ?? null,
      currency: m.currency,
      time: m.regularMarketTime,
    };
  } catch {
    return null;
  }
}

// 台股輸入「2330」→ 先試上市 .TW，再試上櫃 .TWO
function candidates(market, ticker) {
  const t = ticker.trim().toUpperCase();
  if (market === 'TW') {
    if (/\.(TW|TWO)$/.test(t)) return [t];
    return [`${t}.TW`, `${t}.TWO`];
  }
  return [t.replace(/\./g, '-')]; // BRK.B → BRK-B
}

async function resolve(key) {
  const [market, ticker] = key.split(':');
  for (const sym of candidates(market, ticker)) {
    const q = await chart(sym);
    if (q) return q;
  }
  return null;
}

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const keys = [...new Set(
    (url.searchParams.get('symbols') || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^(US|TW):[A-Za-z0-9.\-^]{1,15}$/.test(s))
  )].slice(0, MAX_SYMBOLS);

  const [fx, ...results] = await Promise.all([chart('TWD=X'), ...keys.map(resolve)]);
  const quotes = {};
  keys.forEach((k, i) => { quotes[k] = results[i]; });

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
  res.statusCode = 200;
  res.end(JSON.stringify({ quotes, fx: { USDTWD: fx?.price ?? null }, time: Date.now() }));
}
