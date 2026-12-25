// 訂閱方案價目表（台灣）。2026-12 整理，價格會變動，實際以各家官網為準。
// currency: 'USD' 的方案（多為網頁版美元計價）會用即時匯率換算台幣。
// 要新增方案就在對應分類加一行：{ id, vendor, plan, price, freq: 'monthly'|'yearly', currency? }
export const SUBS_UPDATED = '2026-12';

export const SUBSCRIPTIONS = [
  {
    group: 'AI 工具',
    items: [
      { id: 'chatgpt-plus', vendor: 'ChatGPT', plan: 'Plus', price: 690, freq: 'monthly' },
      { id: 'chatgpt-pro', vendor: 'ChatGPT', plan: 'Pro', price: 200, freq: 'monthly', currency: 'USD' },
      { id: 'claude-pro', vendor: 'Claude', plan: 'Pro（App 訂閱）', price: 690, freq: 'monthly' },
      { id: 'claude-pro-web', vendor: 'Claude', plan: 'Pro（網頁 年繳）', price: 204, freq: 'yearly', currency: 'USD' },
      { id: 'claude-max5', vendor: 'Claude', plan: 'Max 5x', price: 100, freq: 'monthly', currency: 'USD' },
      { id: 'claude-max20', vendor: 'Claude', plan: 'Max 20x', price: 200, freq: 'monthly', currency: 'USD' },
      { id: 'google-ai-plus', vendor: 'Google AI', plan: 'Plus（400GB）', price: 165, freq: 'monthly' },
      { id: 'google-ai-pro', vendor: 'Google AI', plan: 'Pro（Gemini＋5TB）', price: 650, freq: 'monthly' },
      { id: 'perplexity-pro', vendor: 'Perplexity', plan: 'Pro', price: 20, freq: 'monthly', currency: 'USD' },
      { id: 'cursor-pro', vendor: 'Cursor', plan: 'Pro', price: 20, freq: 'monthly', currency: 'USD' },
      { id: 'copilot-pro', vendor: 'GitHub Copilot', plan: 'Pro', price: 10, freq: 'monthly', currency: 'USD' },
      { id: 'midjourney-basic', vendor: 'Midjourney', plan: 'Basic', price: 10, freq: 'monthly', currency: 'USD' },
    ],
  },
  {
    group: '影音串流',
    items: [
      { id: 'netflix-basic', vendor: 'Netflix', plan: '基本', price: 290, freq: 'monthly' },
      { id: 'netflix-std', vendor: 'Netflix', plan: '標準', price: 380, freq: 'monthly' },
      { id: 'netflix-premium', vendor: 'Netflix', plan: '高級', price: 460, freq: 'monthly' },
      { id: 'disney-std', vendor: 'Disney+', plan: '標準', price: 285, freq: 'monthly' },
      { id: 'disney-std-y', vendor: 'Disney+', plan: '標準 年繳', price: 2790, freq: 'yearly' },
      { id: 'disney-premium', vendor: 'Disney+', plan: '高級', price: 335, freq: 'monthly' },
      { id: 'disney-premium-y', vendor: 'Disney+', plan: '高級 年繳', price: 3280, freq: 'yearly' },
      { id: 'yt-individual', vendor: 'YouTube Premium', plan: '個人', price: 199, freq: 'monthly' },
      { id: 'yt-duo', vendor: 'YouTube Premium', plan: '雙人', price: 299, freq: 'monthly' },
      { id: 'yt-family', vendor: 'YouTube Premium', plan: '家庭', price: 479, freq: 'monthly' },
      { id: 'yt-student', vendor: 'YouTube Premium', plan: '學生', price: 119, freq: 'monthly' },
    ],
  },
  {
    group: '音樂',
    items: [
      { id: 'spotify-individual', vendor: 'Spotify', plan: '個人', price: 168, freq: 'monthly' },
      { id: 'spotify-duo', vendor: 'Spotify', plan: 'Duo', price: 228, freq: 'monthly' },
      { id: 'spotify-family', vendor: 'Spotify', plan: '家庭', price: 298, freq: 'monthly' },
      { id: 'spotify-student', vendor: 'Spotify', plan: '學生', price: 88, freq: 'monthly' },
      { id: 'apple-music', vendor: 'Apple Music', plan: '個人', price: 165, freq: 'monthly' },
      { id: 'apple-music-family', vendor: 'Apple Music', plan: '家庭', price: 295, freq: 'monthly' },
      { id: 'apple-music-student', vendor: 'Apple Music', plan: '學生', price: 90, freq: 'monthly' },
    ],
  },
  {
    group: '雲端空間',
    items: [
      { id: 'icloud-50', vendor: 'iCloud+', plan: '50GB（含 Apple TV／Arcade）', price: 30, freq: 'monthly' },
      { id: 'icloud-200', vendor: 'iCloud+', plan: '200GB', price: 90, freq: 'monthly' },
      { id: 'icloud-2t', vendor: 'iCloud+', plan: '2TB', price: 300, freq: 'monthly' },
      { id: 'icloud-6t', vendor: 'iCloud+', plan: '6TB', price: 900, freq: 'monthly' },
      { id: 'icloud-12t', vendor: 'iCloud+', plan: '12TB', price: 1790, freq: 'monthly' },
      { id: 'gone-100', vendor: 'Google One', plan: '100GB', price: 65, freq: 'monthly' },
      { id: 'gone-100-y', vendor: 'Google One', plan: '100GB 年繳', price: 650, freq: 'yearly' },
      { id: 'gone-2t', vendor: 'Google One', plan: '2TB', price: 330, freq: 'monthly' },
      { id: 'gone-2t-y', vendor: 'Google One', plan: '2TB 年繳', price: 3300, freq: 'yearly' },
      { id: 'm365-family', vendor: 'Microsoft 365', plan: '家用版', price: 419, freq: 'monthly' },
      { id: 'm365-family-y', vendor: 'Microsoft 365', plan: '家用版 年繳', price: 4190, freq: 'yearly' },
    ],
  },
  {
    group: '外送／交通',
    items: [
      { id: 'uberone', vendor: 'Uber One', plan: '月繳', price: 199, freq: 'monthly' },
      { id: 'uberone-y', vendor: 'Uber One', plan: '年繳', price: 1990, freq: 'yearly' },
      { id: 'uberone-student', vendor: 'Uber One', plan: '學生', price: 139, freq: 'monthly' },
    ],
  },
];

export const findSub = (id) => SUBSCRIPTIONS.flatMap((g) => g.items).find((i) => i.id === id);
