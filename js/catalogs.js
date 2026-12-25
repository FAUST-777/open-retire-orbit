// 稅務與固定開支模板（台灣）。格式同 subscriptions.js：{ id, vendor, plan, price, freq }
// 稅額依財政部／交通部公告（2026-12 整理）；模板金額只是常見參考值，加入後可自行修改。

// ---------- 綜合所得稅（115 年度，116 年 5 月申報）----------
export const TAX_YEAR_RULES = {
  exemption: 101000,        // 免稅額（每人）
  standard: 136000,         // 標準扣除額（單身）
  salaryDeduction: 227000,  // 薪資所得特別扣除額上限
  brackets: [               // [淨所得上限, 稅率, 累進差額]
    [610000, 0.05, 0],
    [1380000, 0.12, 42700],
    [2770000, 0.2, 153100],
    [5190000, 0.3, 430100],
    [Infinity, 0.4, 949100],
  ],
};
// 單身、只有薪資、用標準扣除額的簡易試算（年薪 → 年繳稅額）
export function incomeTax(annualSalary) {
  const r = TAX_YEAR_RULES;
  const net = annualSalary - r.exemption - r.standard - Math.min(annualSalary, r.salaryDeduction);
  if (net <= 0) return 0;
  const [, rate, diff] = r.brackets.find(([cap]) => net <= cap);
  return Math.max(0, Math.round(net * rate - diff));
}

const y = (id, vendor, plan, price) => ({ id, vendor, plan, price, freq: 'yearly' });
export const TAXES = [
  {
    group: '綜合所得稅',
    items: [{ id: 'income-tax', vendor: '綜所稅', plan: '依每年薪資自動試算', price: 0, freq: 'yearly', auto: true }],
  },
  {
    group: '汽車 使用牌照稅（自用小客車／年）',
    items: [
      y('lic-car-600', '汽車牌照稅', '501–600cc', 2160),
      y('lic-car-1200', '汽車牌照稅', '601–1200cc', 4320),
      y('lic-car-1800', '汽車牌照稅', '1201–1800cc', 7120),
      y('lic-car-2400', '汽車牌照稅', '1801–2400cc', 11230),
      y('lic-car-3000', '汽車牌照稅', '2401–3000cc', 15210),
      y('lic-car-4200', '汽車牌照稅', '3001–4200cc', 28220),
      y('lic-car-5400', '汽車牌照稅', '4201–5400cc', 46170),
    ],
  },
  {
    group: '汽車 燃料使用費（自用小客車 汽油／年）',
    items: [
      y('fuel-car-1200', '汽車燃料費', '601–1200cc', 2880),
      y('fuel-car-1800', '汽車燃料費', '1201–1800cc', 4800),
      y('fuel-car-2400', '汽車燃料費', '1801–2400cc', 6180),
      y('fuel-car-3000', '汽車燃料費', '2401–3000cc', 7200),
    ],
  },
  {
    group: '機車 使用牌照稅（150cc 以下免稅）',
    items: [
      y('lic-moto-250', '機車牌照稅', '151–250cc', 800),
      y('lic-moto-500', '機車牌照稅', '251–500cc', 1620),
      y('lic-moto-600', '機車牌照稅', '501–600cc', 2160),
      y('lic-moto-1200', '機車牌照稅', '601–1200cc', 4320),
    ],
  },
  {
    group: '機車 燃料使用費（年）',
    items: [
      y('fuel-moto-125', '機車燃料費', '51–125cc', 450),
      y('fuel-moto-250', '機車燃料費', '126–250cc', 600),
      y('fuel-moto-600', '機車燃料費', '501–600cc', 1200),
      y('fuel-moto-1200', '機車燃料費', '601–1200cc', 1800),
    ],
  },
  {
    group: '不動產（依房屋／土地而定，請照稅單填）',
    items: [
      y('house-tax', '房屋稅', '自住（填稅單金額）', 0),
      y('land-tax', '地價稅', '自用住宅（填稅單金額）', 0),
    ],
  },
];

const m = (id, vendor, plan, price, category, freq = 'monthly') => ({ id, vendor, plan, price, freq, category });
export const EXPENSE_TPL = [
  {
    group: '通訊',
    items: [
      m('tpl-phone', '電話費', '手機月租', 599, '居住'),
      m('tpl-net', '網路費', '家用光纖', 699, '居住'),
    ],
  },
  {
    group: '水電瓦斯（月平均）',
    items: [
      m('tpl-power', '電費', '月平均', 1200, '居住'),
      m('tpl-water', '水費', '月平均', 300, '居住'),
      m('tpl-gas', '瓦斯費', '月平均', 600, '居住'),
    ],
  },
  {
    group: '居住',
    items: [
      m('tpl-rent', '房租', '每月', 15000, '居住'),
      m('tpl-mgmt', '管理費', '每月', 2000, '居住'),
      m('tpl-parking', '停車位', '月租', 3000, '交通'),
    ],
  },
  {
    group: '保險',
    items: [
      m('tpl-life', '壽險', '年繳', 24000, '保險', 'yearly'),
      m('tpl-medical', '醫療險', '年繳', 15000, '保險', 'yearly'),
      m('tpl-accident', '意外險', '年繳', 3000, '保險', 'yearly'),
      m('tpl-nhi', '健保費', '自付（月）', 1300, '保險'),
      m('tpl-car-ins', '汽車保險', '強制＋第三人（年）', 6000, '保險', 'yearly'),
      m('tpl-moto-ins', '機車強制險', '年繳', 500, '保險', 'yearly'),
    ],
  },
  {
    group: '交通',
    items: [
      m('tpl-fuel', '油錢', '每月', 2000, '交通'),
      m('tpl-tpass', '大眾運輸', 'TPASS 月票', 1200, '交通'),
    ],
  },
  {
    group: '生活',
    items: [
      m('tpl-food', '餐費', '每月', 12000, '飲食'),
      m('tpl-parents', '孝親費', '每月', 10000, '孝親'),
      m('tpl-gym', '健身房', '月費', 1500, '娛樂'),
    ],
  },
];

export const findIn = (groups, id) => groups.flatMap((g) => g.items).find((i) => i.id === id);
