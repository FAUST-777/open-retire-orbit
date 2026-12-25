// UI 接線：面板輸入 ↔ state ↔ 計算 ↔ 3D 場景
import { state, save, uid, replaceState, emptyState, sampleState, needsOnboarding, quoteCache, INCOME_CATS, EXPENSE_CATS, LEDGER_CATS, FREQS, DEFAULT_COLOR } from './store.js';
import { project, fmt, fmtShort, fmtP, fmtShortP, pct, privacy, salaryAnnual, salaryActive, ledgerMonthTotal, monthKey, toTWD, usdTwd } from './calc.js';
import { refreshQuotes } from './quotes.js';
import { petIcon, PET_STYLES, COAT_COLORS, PATTERNS, SPECIES, defaultPet } from './pets.js';
import { SUBSCRIPTIONS, SUBS_UPDATED } from './subscriptions.js';
import { TAXES, EXPENSE_TPL, findIn } from './catalogs.js';
import { createScene } from './scene.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const scene = createScene($('#stage'));
let model = project(state);

// ---------- 清單欄位定義（要加欄位改這裡） ----------
const today = () => { const d = new Date(); return `${monthKey(d)}-${String(d.getDate()).padStart(2, '0')}`; };
let ledgerMonth = monthKey();

const thisYear = new Date().getFullYear();
const LISTS = {
  salaries: {
    el: '#salaryList', cls: 'sal',
    fields: [
      { key: 'name', type: 'text', placeholder: '名稱（例：現在的公司）' },
      { key: 'startYear', type: 'number', placeholder: '從（西元）', label: '從' },
      { key: 'endYear', type: 'number', placeholder: '到（空=退休）', label: '到' },
      { key: 'mode', type: 'select', options: [{ value: 'annual', label: '年薪' }, { value: 'monthly', label: '月薪' }] },
      { key: 'amount', type: 'number', placeholder: '金額' },
      { key: 'bonusMonths', type: 'number', placeholder: '年終月數', show: (row) => row.mode === 'monthly' },
    ],
    create: () => {
      const last = Math.max(0, ...state.salaries.map((r) => +r.endYear || 0));
      return { id: uid(), name: '', startYear: last ? last + 1 : thisYear, endYear: 0, mode: 'annual', amount: 0, bonusMonths: 0 };
    },
    extra: (row) => {
      const yr = salaryAnnual(row);
      if (!yr) return '';
      const from = +row.startYear || thisYear, to = +row.endYear || thisYear + (+state.profile.retireAge - +state.profile.age) - 1;
      const now = salaryActive(row, thisYear);
      return `<span>年薪 <b>${fmtShortP(yr)}</b></span><span>月均 <b>${fmtShortP(yr / 12)}</b></span>
        <span>${from}–${+row.endYear ? to : '退休'}${to >= from ? `（${to - from + 1} 年）` : ''}</span>${now ? '<span class="up">今年有領</span>' : ''}`;
    },
  },
  taxes: {
    el: '#taxList', cls: 'sub',
    fields: [
      { key: 'name', type: 'text', placeholder: '稅目' },
      { key: 'amount', type: 'number', placeholder: '金額', readonly: (row) => row.auto },
      { key: 'freq', type: 'select', options: FREQS },
    ],
    create: () => ({ id: uid(), name: '', amount: 0, freq: 'yearly' }),
    extra: (row) => (row.auto ? `<span>依每年薪資自動試算（單身、標準扣除），今年約 <b>${fmt(model.incomeTaxNow)}</b>，退休後為 0</span>` : ''),
  },
  accounts: {
    el: '#accountList', cls: 'acct',
    fields: [
      { key: 'name', type: 'text', placeholder: '帳戶名稱（例：台新活存）' },
      { key: 'currency', type: 'select', options: [{ value: 'TWD', label: 'TWD' }, { value: 'USD', label: 'USD' }] },
      { key: 'amount', type: 'number', placeholder: '餘額' },
    ],
    create: () => ({ id: uid(), name: '', currency: 'TWD', amount: 0 }),
    extra: (row) => (row.currency === 'USD' && row.amount ? `<span>≈ <b>${fmtP(toTWD(row.amount, 'USD'))}</b></span>` : ''),
  },
  ledger: {
    el: '#ledgerList', cls: 'ledger',
    rows: () => state.ledger.filter((e) => String(e.date).startsWith(ledgerMonth)).sort((a, b) => String(b.date).localeCompare(a.date)),
    fields: [
      { key: 'date', type: 'date' },
      { key: 'name', type: 'text', placeholder: '項目' },
      { key: 'category', type: 'select', options: LEDGER_CATS.map((c) => ({ value: c, label: c })) },
      { key: 'amount', type: 'number', placeholder: '金額' },
    ],
    create: () => ({ id: uid(), date: today(), name: '', category: LEDGER_CATS[0], amount: 0 }),
  },
  incomes: {
    el: '#incomeList', cls: 'flow',
    fields: [
      { key: 'name', type: 'text', placeholder: '名稱' },
      { key: 'category', type: 'select', options: INCOME_CATS.map((c) => ({ value: c, label: c })) },
      { key: 'amount', type: 'number', placeholder: '金額' },
      { key: 'freq', type: 'select', options: FREQS },
    ],
    create: () => ({ id: uid(), name: '', category: INCOME_CATS[0], amount: 0, freq: 'monthly' }),
  },
  expenses: {
    el: '#expenseList', cls: 'flow',
    fields: [
      { key: 'name', type: 'text', placeholder: '名稱' },
      { key: 'category', type: 'select', options: EXPENSE_CATS.map((c) => ({ value: c, label: c })) },
      { key: 'amount', type: 'number', placeholder: '金額' },
      { key: 'freq', type: 'select', options: FREQS },
    ],
    create: () => ({ id: uid(), name: '', category: EXPENSE_CATS[0], amount: 0, freq: 'monthly' }),
  },
  subs: {
    el: '#subList', cls: 'sub',
    fields: [
      { key: 'name', type: 'text', placeholder: '訂閱名稱' },
      { key: 'amount', type: 'number', placeholder: '金額' },
      { key: 'freq', type: 'select', options: FREQS },
    ],
    create: () => ({ id: uid(), name: '', amount: 0, freq: 'monthly' }),
  },
  loans: {
    el: '#loanList', cls: 'loan',
    fields: [
      { key: 'name', type: 'text', placeholder: '名稱（例：房貸）' },
      { key: 'monthly', type: 'number', placeholder: '每月還款' },
      { key: 'endYear', type: 'number', placeholder: '最後一年(西元)' },
    ],
    create: () => ({ id: uid(), name: '', monthly: 0, endYear: new Date().getFullYear() + 20 }),
    extra: (row) => {
      const left = (+row.endYear || 0) - new Date().getFullYear() + 1;
      if (!row.endYear) return '';
      if (left <= 0) return '<span class="up">已繳清，不再計入</span>';
      const endAge = +state.profile.age + left - 1;
      return `<span>還要繳 <b>${left}</b> 年（到 ${endAge} 歲）</span><span>剩餘總額約 <b>${fmtShort((+row.monthly || 0) * 12 * left)}</b></span>`;
    },
  },
  holdings: {
    el: '#holdingList', cls: 'hold',
    fields: [
      { key: 'market', type: 'select', options: [{ value: 'TW', label: '台股' }, { value: 'US', label: '美股' }] },
      { key: 'ticker', type: 'text', placeholder: '代號' },
      { key: 'shares', type: 'number', placeholder: '數量（股，零股計）', label: '數量（股）' },
      { key: 'cost', type: 'number', placeholder: '成本價（每股）', label: '成本價（每股）' },
    ],
    create: () => ({ id: uid(), market: 'TW', ticker: '', shares: 0, cost: 0 }),
    extra: (row) => {
      const h = model.holdings.find((x) => x.id === row.id);
      if (!h || !row.ticker) return '';
      if (!(+row.shares) || !(+row.cost)) return '<span class="down">請填：數量（股數，零股計，1 張 = 1000 股）＋ 成本價（每股買進均價）</span>';
      const cur = h.currency === 'USD' ? 'US$' : 'NT$';
      return `
        ${h.name ? `<span>${esc(h.name)}</span>` : ''}
        <span>現價 <b>${h.live ? `${cur}${h.price.toLocaleString()}` : '—'}</b></span>
        ${h.dayChange != null ? `<span class="${h.dayChange >= 0 ? 'up' : 'down'}">今日 ${pct(h.dayChange)}</span>` : ''}
        <span>市值 <b>${fmtShortP(h.valueTWD)}</b></span>
        <span class="${h.pnlTWD >= 0 ? 'up' : 'down'}">損益 ${fmtShortP(h.pnlTWD)} (${pct(h.pnlPct)})</span>`;
    },
  },
};

const COLOR_LISTS = ['salaries', 'taxes', 'incomes', 'expenses', 'subs', 'loans', 'accounts', 'holdings'];
const petBtn = (obj) => `<button type="button" class="petbtn" data-pet title="貓狗標籤">${obj.pet ? `<img src="${petIcon(obj.pet, obj.color || '#00f0ff', 2)}" alt="">` : '🐾'}</button>`;

const DECIMAL_KEYS = new Set(['shares', 'cost', 'bonusMonths']);
const ZERO_BLANK_KEYS = new Set(['shares', 'cost']);
function fieldHTML(f, row) {
  if (f.show && !f.show(row)) return '<span class="gap"></span>';
  const ro = f.readonly?.(row) ? ' readonly' : '';
  let v = ro ? Math.round(model.incomeTaxNow) : row[f.key];
  if (/Year$/.test(f.key) && !+v) v = ''; // 年份 0 = 不限，顯示空白
  if (ZERO_BLANK_KEYS.has(f.key) && !+v) v = ''; // 未填顯示空白，才看得到提示文字
  if (f.type === 'select') {
    return `<select data-key="${f.key}">${f.options.map((o) => `<option value="${esc(o.value)}"${o.value === v ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
  }
  // 手機直接跳數字鍵盤：年份／金額用純數字，股數、成本價、年終月數可能有小數
  const im = f.type === 'number' ? ` inputmode="${DECIMAL_KEYS.has(f.key) ? 'decimal' : 'numeric'}"` : '';
  return `<input type="${f.type}" data-key="${f.key}" value="${esc(v)}" placeholder="${f.placeholder || ''}"${f.label ? ` aria-label="${f.label}"` : ''}${f.type === 'number' ? ' step="any" min="0"' : ''}${im}${ro} />`;
}

function renderList(name) {
  const def = LISTS[name];
  const rows = def.rows ? def.rows() : state[name];
  $(def.el).innerHTML = (rows.length || !def.rows ? '' : '<p class="hint">這個月還沒有記帳</p>') + rows.map((row) => `
    <div class="item ${def.cls}" data-id="${row.id}">
      ${def.fields.map((f) => fieldHTML(f, row)).join('')}
      <div class="tools">${COLOR_LISTS.includes(name) ? `${petBtn(row)}<input type="color" class="swatch" data-key="color" value="${esc(row.color || '#00f0ff')}" title="顏色" />` : ''}<button class="del" title="刪除">✕</button></div>
      ${def.extra ? `<div class="extra">${def.extra(row)}</div>` : ''}
    </div>`).join('');
  if (CATALOGS[name]) renderCatalog(name);
}

function refreshExtras(name) {
  const def = LISTS[name];
  if (!def.extra) return;
  state[name].forEach((row) => {
    const el = $(`${def.el} [data-id="${row.id}"] .extra`);
    if (el) el.innerHTML = def.extra(row);
  });
}

// 事件代理：輸入即時寫回 state（不重繪清單，避免游標跳走）
Object.entries(LISTS).forEach(([name, def]) => {
  const root = $(def.el);
  root.addEventListener('input', (e) => {
    const item = e.target.closest('.item');
    const key = e.target.dataset.key;
    if (!item || !key) return;
    const row = state[name].find((r) => r.id === item.dataset.id);
    row[key] = e.target.type === 'number' ? (e.target.value === '' ? 0 : +e.target.value) : e.target.value;
    changed();
  });
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-pet]')) {
      const row = state[name].find((r) => r.id === e.target.closest('.item').dataset.id);
      openPet(row, row.name || row.ticker || '', () => renderList(name));
      return;
    }
    if (!e.target.classList.contains('del')) return;
    const id = e.target.closest('.item').dataset.id;
    state[name] = state[name].filter((r) => r.id !== id);
    renderList(name);
    changed();
  });
  if (name === 'salaries') root.addEventListener('change', (e) => { if (e.target.dataset.key === 'mode') renderList('salaries'); });
  // 記帳日期改到別的月份 → 重繪月份選單
  if (name === 'ledger') {
    root.addEventListener('change', (e) => {
      if (e.target.dataset.key === 'date') { ledgerMonth = String(e.target.value).slice(0, 7) || ledgerMonth; renderLedger(); }
    });
  }
  // 持股代號改完（離開欄位）就自動抓報價
  if (name === 'holdings') {
    root.addEventListener('change', (e) => {
      if (e.target.dataset.key === 'market') {
        const item = e.target.closest('.item'), row = state.holdings.find((r) => r.id === item.dataset.id);
        if (['#00f0ff', '#ff2bd6'].includes(row.color)) { row.color = DEFAULT_COLOR.holdings(0, row); $('.swatch', item).value = row.color; changed(); }
      }
      if (['ticker', 'market'].includes(e.target.dataset.key)) updateQuotes(true);
    });
  }
});

$$('[data-add]').forEach((btn) => btn.addEventListener('click', () => {
  const name = btn.dataset.add;
  const row = LISTS[name].create();
  if (DEFAULT_COLOR[name]) row.color = DEFAULT_COLOR[name](state[name].length, row);
  state[name].push(row);
  if (name === 'ledger') { ledgerMonth = monthKey(); renderLedger(); } else renderList(name);
  changed();
  revealItem(LISTS[name].el, row.id);
}));

// 新增後把畫面捲到那一筆並閃一下；桌機順便把游標放進第一格，
// 手機不自動叫出鍵盤（鍵盤會蓋住剛捲過去的項目），點一下欄位再輸入
function revealItem(listSel, id) {
  const item = $(`${listSel} [data-id="${id}"]`);
  if (!item) return;
  item.classList.remove('just-added');
  void item.offsetWidth; // 重新觸發動畫
  item.classList.add('just-added');
  requestAnimationFrame(() => {
    item.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    if (innerWidth > 820) $('input, select', item)?.focus({ preventScroll: true });
  });
}

// 個人設定欄位（data-profile）
$$('[data-profile]').forEach((input) => {
  input.addEventListener('input', () => {
    state.profile[input.dataset.profile] = input.type === 'text' ? input.value.trim() : input.value === '' ? 0 : +input.value;
    changed();
  });
});
function fillProfile() {
  $$('[data-profile]').forEach((input) => { input.value = state.profile[input.dataset.profile] ?? ''; });
}

// ---------- 貓狗標籤（紙娃娃，移植自吸貓擼狗店） ----------
let petTarget = null;
function openPet(obj, label, refresh) {
  petTarget = { obj, refresh };
  $('#petFor').textContent = label;
  renderPetEditor();
  $('#petModal').hidden = false;
}
function renderPetEditor() {
  const o = petTarget.obj, p = o.pet;
  $('#petPreview').hidden = !p;
  $('#petEmpty').hidden = !!p;
  if (p) $('#petPreview').src = petIcon(p, o.color || '#00f0ff', 5);
  const chip = (k, v, label, on) => `<button type="button" class="chip ${on ? 'on' : ''}" data-k="${k}" data-v="${v}">${label}</button>`;
  $('[data-petopt=species]').innerHTML = chip('species', '', '不放', !p) + SPECIES.map((s) => chip('species', s.id, s.name, p?.species === s.id)).join('');
  $$('#petModal .pet-group').forEach((g, i) => { g.hidden = i > 0 && !p; });
  if (!p) return;
  $('[data-petopt=st]').innerHTML = PET_STYLES[p.species].map((s) => chip('st', s.id, s.name, p.st === s.id)).join('');
  $('[data-petopt=cid]').innerHTML = COAT_COLORS.map((c) => chip('cid', c.id, `<i style="background:${c.b}"></i>${c.name}`, p.cid === c.id)).join('');
  $('[data-petopt=pat]').innerHTML = PATTERNS.map((t) => chip('pat', t.id, t.name, p.pat === t.id)).join('');
}
$('#petModal').addEventListener('click', (e) => {
  if (e.target.id === 'petModal' || e.target.id === 'petDone') { $('#petModal').hidden = true; return; }
  const b = e.target.closest('[data-k]');
  if (!b) return;
  const o = petTarget.obj, k = b.dataset.k, v = b.dataset.v;
  if (k === 'species') o.pet = v ? defaultPet(v) : null;
  else {
    o.pet = { ...o.pet, [k]: v };
    const st = k === 'st' && PET_STYLES[o.pet.species].find((x) => x.id === v);
    if (st?.cid) o.pet.cid = st.cid; // 選品種時帶入該品種預設毛色（同原遊戲）
  }
  renderPetEditor();
  petTarget.refresh();
  changed();
});
// ---------- 點選清單：訂閱方案／稅務／固定開支模板 ----------
const subPrice = (it) => (it.currency === 'USD' ? Math.round(it.price * usdTwd()) : it.price);
const CATALOGS = {
  subs: { el: '#subCatalog', search: '#subSearch', groups: SUBSCRIPTIONS, key: 'subId',
    make: (it) => ({ subId: it.id, name: `${it.vendor} ${it.plan}`, amount: subPrice(it), freq: it.freq }) },
  taxes: { el: '#taxCatalog', groups: TAXES, key: 'taxId',
    make: (it) => ({ taxId: it.id, name: it.auto ? '綜所稅（自動試算）' : `${it.vendor} ${it.plan}`, amount: it.price, freq: it.freq, ...(it.auto ? { auto: true } : {}) }) },
  expenses: { el: '#tplCatalog', groups: EXPENSE_TPL, key: 'tplId',
    make: (it) => ({ tplId: it.id, name: it.vendor, category: it.category, amount: it.price, freq: it.freq }) },
};
function renderCatalog(name) {
  const c = CATALOGS[name];
  const q = c.search ? $(c.search).value.trim().toLowerCase() : '';
  const have = new Set(state[name].map((s) => s[c.key]));
  $(c.el).innerHTML = c.groups.map((g) => {
    const items = g.items.filter((i) => !q || `${i.vendor} ${i.plan}`.toLowerCase().includes(q));
    if (!items.length) return '';
    return `<div class="sub-group"><small>${g.group}</small><div class="chips">${items.map((i) => `
      <button type="button" class="chip sub ${have.has(i.id) ? 'on' : ''}" data-cat="${name}" data-id="${i.id}"><b>${esc(i.vendor)}</b> ${esc(i.plan)}
        <span>${i.auto ? '依薪資試算' : i.price ? `NT$ ${subPrice(i).toLocaleString()}／${i.freq === 'yearly' ? '年' : '月'}${i.currency === 'USD' ? ` · US$${i.price}` : ''}` : '自填金額'}</span></button>`).join('')}</div></div>`;
  }).join('') || '<p class="hint">找不到符合的項目，可以按下方「自訂」自己加。</p>';
}
$('#subsUpdated').textContent = SUBS_UPDATED;
$('#subSearch').addEventListener('input', () => renderCatalog('subs'));
Object.entries(CATALOGS).forEach(([name, c]) => $(c.el).addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]');
  if (!b) return;
  const id = b.dataset.id, idx = state[name].findIndex((s) => s[c.key] === id);
  if (idx >= 0) state[name].splice(idx, 1);
  else {
    const it = findIn(c.groups, id);
    state[name].push({ id: uid(), ...c.make(it), color: DEFAULT_COLOR[name](state[name].length) });
    toast(`已加入 ${it.vendor} ${it.plan}${it.price || it.auto ? '' : '，記得填金額'}`);
  }
  renderList(name);
  changed();
}));

// ---------- 支出：固定／額外切換、記帳月份 ----------
$$('[data-emode]').forEach((b) => b.addEventListener('click', () => {
  $$('[data-emode]').forEach((x) => x.classList.toggle('active', x === b));
  $$('[data-epane]').forEach((p) => { p.hidden = p.dataset.epane !== b.dataset.emode; });
}));
function renderLedger() {
  const months = new Set([monthKey(), ledgerMonth, ...state.ledger.map((e) => String(e.date).slice(0, 7)).filter(Boolean)]);
  $('#ledgerMonth').innerHTML = [...months].sort().reverse()
    .map((mo) => `<option value="${mo}"${mo === ledgerMonth ? ' selected' : ''}>${mo.replace('-', ' 年 ')} 月</option>`).join('');
  renderList('ledger');
  recompute();
}
$('#ledgerMonth').addEventListener('change', (e) => { ledgerMonth = e.target.value; renderLedger(); });

// ---------- 總表：水位圖 + 逐年表 ----------
function renderSummary() {
  const m = model, p = state.profile, s = m.series;
  const retireYear = new Date().getFullYear() + m.yearsToRetire;
  const onTrack = m.gapAtRetire <= 0;
  const cards = [
    ['距離退休', m.yearsToRetire ? `${m.yearsToRetire} 年（${retireYear}）` : '已到退休年齡', ''],
    ['退休需要（財務自由目標）', fmt(m.fireTarget), ''],
    ['目前總資產', fmtP(m.netWorth), ''],
    ['目前還差', m.gapNow ? fmtP(m.gapNow) : '已達標 ✓', m.gapNow ? 'neg' : 'good'],
    [`照現況 ${p.retireAge} 歲時資產`, fmtP(m.atRetire), onTrack ? 'good' : 'neg'],
    [onTrack ? '屆時超出目標' : '屆時仍差', fmtP(Math.abs(m.gapAtRetire)), onTrack ? 'good' : 'neg'],
    ['要準時達標每月需存', fmt(m.monthlyRequired), m.monthlyRequired > m.monthlyNet ? 'neg' : 'good'],
    ['目前每月結餘', fmt(m.monthlyNet), m.monthlyNet < 0 ? 'neg' : ''],
  ];
  $('#summaryCards').innerHTML = cards.map(([k, v, c]) => `<div class="${c}"><small>${k}</small><b>${v}</b></div>`).join('');

  // 水位圖（SVG）
  const W = 400, H = 190, L = 44, B = 22, T = 10;
  const vals = s.map((r) => r.end);
  const max = Math.max(m.fireTarget, ...vals, 1), min = Math.min(0, ...vals);
  const X = (i) => L + (i / Math.max(1, s.length - 1)) * (W - L - 6);
  const Y = (v) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const line = s.map((r, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(r.end).toFixed(1)}`).join('');
  const area = `${line}L${X(s.length - 1)},${Y(Math.max(0, min))}L${X(0)},${Y(Math.max(0, min))}Z`;
  const ri = s.findIndex((r) => r.retired);
  const ticks = s.map((r, i) => (r.age % 10 === 0 ? `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${r.age}</text>` : '')).join('');
  $('#waterChart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#00f0ff" stop-opacity=".45"/><stop offset="1" stop-color="#00f0ff" stop-opacity="0"/></linearGradient></defs>
    <path d="${area}" fill="url(#wg)"/>
    <line x1="${L}" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" class="zero"/>
    <line x1="${L}" x2="${W}" y1="${Y(m.fireTarget)}" y2="${Y(m.fireTarget)}" class="target"/>
    <text x="${W - 4}" y="${Y(m.fireTarget) - 4}" text-anchor="end" class="t-target">目標 ${fmtShort(m.fireTarget)}</text>
    ${ri >= 0 ? `<line x1="${X(ri)}" x2="${X(ri)}" y1="${T}" y2="${H - B}" class="retire"/><text x="${X(ri) + 3}" y="${T + 10}" class="t-retire">${s[ri].age} 歲退休</text>` : ''}
    <path d="${line}" class="curve"/>
    <text x="${L - 4}" y="${Y(max) + 4}" text-anchor="end">${fmtShortP(max)}</text>
    <text x="${L - 4}" y="${Y(0) + 4}" text-anchor="end">0</text>
    ${ticks}
  </svg>`;

  // 逐年表
  const cls = (r) => [r.retired && 'retired', r.age === +p.retireAge && 'mark-retire', r.age === m.fireAge && 'mark-fire', r.end < 0 && 'neg'].filter(Boolean).join(' ');
  // 逐年收支圖：收入／支出柱（左軸）＋ 年底資產線（右軸）
  const maxF = Math.max(1, ...s.map((r) => Math.max(r.income, r.expense)));
  const maxE = Math.max(1, ...vals), minE = Math.min(0, ...vals);
  const cw = (W - L - 6) / s.length, PH = H - T - B;
  const YF = (v) => T + (1 - v / maxF) * PH;
  const YE = (v) => T + (1 - (v - minE) / (maxE - minE)) * PH;
  const bars = s.map((r, i) => {
    const x = L + i * cw, w = Math.max(0.6, cw * 0.4);
    return `<rect class="inc" x="${x + cw * 0.08}" y="${YF(r.income)}" width="${w}" height="${T + PH - YF(r.income)}"/><rect class="exp" x="${x + cw * 0.5}" y="${YF(r.expense)}" width="${w}" height="${T + PH - YF(r.expense)}"/>`;
  }).join('');
  const endLine = s.map((r, i) => `${i ? 'L' : 'M'}${(L + (i + 0.5) * cw).toFixed(1)},${YE(r.end).toFixed(1)}`).join('');
  const hits = s.map((r, i) => `<rect class="hit" data-i="${i}" x="${L + i * cw}" y="${T}" width="${cw}" height="${PH}"/>`).join('');
  const yTicks = s.map((r, i) => (r.age % 10 === 0 ? `<text x="${L + (i + 0.5) * cw}" y="${H - 6}" text-anchor="middle">${r.age}</text>` : '')).join('');
  $('#yearChart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    ${ri >= 0 ? `<line x1="${L + ri * cw}" x2="${L + ri * cw}" y1="${T}" y2="${H - B}" class="retire"/>` : ''}
    ${bars}<path d="${endLine}" class="endline"/>
    <text x="${L - 4}" y="${T + 8}" text-anchor="end">${fmtShort(maxF)}</text>
    <text x="${L - 4}" y="${T + PH}" text-anchor="end">0</text>
    <text x="${W - 4}" y="${T + 8}" text-anchor="end" class="t-end">資產 ${fmtShortP(maxE)}</text>
    ${yTicks}<line class="cursor" x1="-10" x2="-10" y1="${T}" y2="${H - B}"/>${hits}
  </svg>`;

  const table = `<thead><tr><th>年齡</th><th>年份</th><th>收入</th><th>支出</th><th>投資收益</th><th>年底資產</th></tr></thead><tbody>${
    s.map((r) => `<tr class="${cls(r)}"><td>${r.age}${r.age === +p.retireAge ? ' 🏁' : r.age === m.fireAge ? ' ★' : ''}${r.loanEnds.length ? ` <small class="loan-end">${esc(r.loanEnds.join('、'))}繳清</small>` : ''}</td><td>${r.year}</td><td>${fmtShortP(r.income)}</td><td>${fmtShort(r.expense)}</td><td>${fmtShortP(r.growth)}</td><td><b>${fmtShortP(r.end)}</b></td></tr>`).join('')
  }</tbody>`;
  $$('[data-projection-table]').forEach((el) => { el.innerHTML = table; });
}

// 逐年收支圖：點／滑過顯示該年數字
function readYear(e) {
  const hit = e.target.closest('.hit');
  if (!hit) return;
  const r = model.series[+hit.dataset.i];
  const cur = $('#yearChart .cursor'), x = +hit.getAttribute('x') + +hit.getAttribute('width') / 2;
  cur.setAttribute('x1', x); cur.setAttribute('x2', x);
  $('#yearRead').innerHTML = `<b>${r.age} 歲</b>（${r.year}）${r.retired ? '・退休' : ''}　收入 <b class="inc">${fmtShortP(r.income)}</b>　支出 <b class="exp">${fmtShort(r.expense)}</b>　投資收益 ${fmtShortP(r.growth)}　年底資產 <b>${fmtShortP(r.end)}</b>`;
}
$('#yearChart').addEventListener('pointermove', readYear);
$('#yearChart').addEventListener('click', readYear);

// ---------- 重新計算 ----------
let sceneTimer;
function changed() {
  save();
  recompute();
  clearTimeout(sceneTimer);
  sceneTimer = setTimeout(() => scene.update(model), 250); // 打字時不要每個字都重建 3D
}

function setKPI(key, text, cls = '') {
  const el = $(`[data-kpi="${key}"]`);
  el.className = `kpi ${cls}`;
  $('b', el).textContent = text;
}

function recompute() {
  model = project(state);
  setKPI('netWorth', fmtShortP(model.netWorth));
  setKPI('monthlyNet', fmtShort(model.monthlyNet), model.monthlyNet < 0 ? 'neg' : '');
  setKPI('savingsRate', `${model.savingsRate.toFixed(1)}%`, model.savingsRate < 0 ? 'neg' : model.savingsRate >= 30 ? 'good' : '');
  setKPI('fireAge', model.fireAge != null ? `${model.fireAge} 歲` : '未達成', model.fireAge != null ? 'good' : 'neg');
  setKPI('countdown', model.yearsToRetire ? `${model.yearsToRetire} 年` : '已退休');
  setKPI('gap', model.gapNow ? fmtShortP(model.gapNow) : '已達標', model.gapNow ? 'neg' : 'good');

  $('#incomeTotal').textContent = `月 ${fmtP(model.income)}`;
  const nextChange = state.salaries.map((r) => +r.startYear).filter((y) => y > thisYear).sort((a, b) => a - b)[0];
  $('#salaryTotal').textContent = model.salary ? `月 ${fmtP(model.salary)}` : '';
  $('#salaryHint').innerHTML = `可以分好幾段：例如 2026–2029 現職、2030 起換工作。${nextChange ? `<b>${nextChange}</b> 年起月均薪資變成 <b>${fmtP(model.salaryInYear(nextChange))}</b>。` : ''}到了退休年齡就全部停止。`;
  $('#hello').textContent = state.profile.name ? `Hi, ${state.profile.name}` : '';
  $('#expenseTotal').textContent = `月 ${fmt(model.expense)}`;
  $('#investTotal').textContent = fmtP(model.invested);
  $('#cashTotal').textContent = fmtP(model.cash);
  $('#ledgerMonthTotal').textContent = fmt(ledgerMonthTotal(state.ledger, ledgerMonth));
  $('#ledgerAvg').textContent = fmt(model.extraExpense);
  refreshExtras('accounts');
  refreshExtras('loans');
  refreshExtras('salaries');
  refreshExtras('taxes');
  const autoTax = state.taxes.find((t) => t.auto);
  if (autoTax) { const el = $(`#taxList [data-id="${autoTax.id}"] [data-key=amount]`); if (el) el.value = Math.round(model.incomeTaxNow); }
  $('#taxTotal').textContent = model.taxMonthly ? `年 ${fmt(model.taxMonthly * 12)}` : '';
  $('#subTotal').textContent = model.subsMonthly ? `月 ${fmt(model.subsMonthly)}` : '';
  $('#loanTotal').textContent = model.loanNow ? `月 ${fmt(model.loanNow)}` : '';
  renderSummary();
  refreshExtras('holdings');

  const p = state.profile;
  const cards = [
    ['財務自由目標', fmt(model.fireTarget)],
    ['退休後每月花費', fmt(model.retireSpend)],
    ['退休後被動收入＋年金', fmtP(model.passive + model.pension)],
    ['每月需從資產提領', fmt(model.retireNeed)],
    [`${p.retireAge} 歲時資產`, fmtP(model.atRetire)],
    ['實質報酬率', `${model.realReturn.toFixed(2)}%`],
    ['財務自由年齡', model.fireAge != null ? `${model.fireAge} 歲` : '規劃期內未達成'],
    ['資金耗盡', model.depleteAge != null ? `${model.depleteAge} 歲` : `撐過 ${p.lifeExpectancy} 歲 ✓`],
  ];
  $('#retireResult').innerHTML = cards.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('');
}

// ---------- 報價 ----------
let quoteBusy = false;
async function updateQuotes(silent = false) {
  if (quoteBusy || !state.holdings.some((h) => h.ticker)) return;
  quoteBusy = true;
  $('#quoteStatus').textContent = '抓取中…';
  try {
    const { count, missing } = await refreshQuotes();
    recompute();
    scene.update(model);
    if (missing.length) toast(`找不到報價：${missing.join('、')}`);
    else if (!silent) toast(`已更新 ${count} 檔報價`);
  } catch (err) {
    toast(`報價失敗：${err.message}`);
  } finally {
    quoteBusy = false;
    showQuoteStatus();
  }
}
function showQuoteStatus() {
  const t = quoteCache.time ? new Date(quoteCache.time).toLocaleTimeString('zh-TW', { hour12: false }) : '—';
  const fx = quoteCache.fx.USDTWD ? `USD/TWD ${quoteCache.fx.USDTWD.toFixed(3)}` : '';
  $('#quoteStatus').textContent = `${t} ${fx}`;
}
$('#refreshQuotes').addEventListener('click', () => updateQuotes());

// ---------- 分頁 / 模式 / 面板 ----------
const modeButtons = $$('.modes [data-mode]');
const forecastView = $('#forecastView');
let activeMode = 'assets';

$$('.tabs [data-tab]').forEach((btn) => btn.addEventListener('click', () => {
  $$('.tabs [data-tab]').forEach((b) => b.classList.toggle('active', b === btn));
  $$('[data-pane]').forEach((s) => s.classList.toggle('active', s.dataset.pane === btn.dataset.tab));
  $('#panel').classList.remove('collapsed');
  syncOffset();
  // 切分頁時自動切到對應的 3D 視圖
  const auto = { income: 'cashflow', expense: 'cashflow', invest: 'assets', summary: 'retire', retire: 'retire' }[btn.dataset.tab];
  if (auto && auto !== activeMode) setMode(auto);
}));
// 面板擋住的區域：桌機在左（往右推），手機在下（往上推）
const syncOffset = () => {
  const panel = $('#panel');
  const open = !panel.classList.contains('collapsed');
  const mobile = innerWidth <= 820;
  document.body.classList.toggle('sheet-open', open && mobile); // 手機開面板時收起上方主數據，騰出操作空間
  scene.setOffset(open && !mobile ? panel.offsetWidth + 16 : 0, open && mobile ? panel.offsetHeight : 0);
};
$('#collapse').addEventListener('click', () => { $('#panel').classList.toggle('collapsed'); syncOffset(); });
window.addEventListener('resize', syncOffset);
syncOffset();
const hud = $('.hud');
new ResizeObserver(() => {
  forecastView.style.setProperty('--forecast-top', `${Math.ceil(hud.getBoundingClientRect().bottom) + 4}px`);
}).observe(hud);

function setMode(mode) {
  activeMode = mode;
  const forecast = mode === 'forecast';
  modeButtons.forEach((b) => {
    const active = b.dataset.mode === mode;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', active);
  });
  forecastView.hidden = !forecast;
  $('#stage').classList.toggle('forecast-background', forecast);
  if (forecast && innerWidth <= 820) {
    $('#panel').classList.add('collapsed');
    syncOffset();
  }
  if (!forecast) scene.setMode(mode);
}
modeButtons.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

// ---------- 匯出 / 匯入 ----------
$('#copyJson').addEventListener('click', async () => {
  const text = JSON.stringify(state);
  const box = $('#jsonText');
  try {
    await navigator.clipboard.writeText(text);
    toast(`已複製（${text.length.toLocaleString()} 字），貼到 LINE 記事本即可`);
  } catch {
    box.value = text; box.focus(); box.select();
    toast('瀏覽器不讓自動複製：文字已放進框框並全選，請手動複製');
  }
});
$('#pasteImport').addEventListener('click', () => {
  const raw = $('#jsonText').value;
  const a = raw.indexOf('{'), b = raw.lastIndexOf('}');
  try {
    if (a < 0 || b < a) throw new Error('框框裡沒有資料文字');
    const data = JSON.parse(raw.slice(a, b + 1));
    if (!data.profile || !Array.isArray(data.incomes)) throw new Error('格式不符');
    loadState(data, '已匯入資料');
    $('#jsonText').value = '';
  } catch (err) {
    toast(`匯入失敗：${err.message}`);
  }
});

$('#exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: `retire-orbit-${new Date().toISOString().slice(0, 10)}.json`,
  });
  a.click();
  URL.revokeObjectURL(a.href);
});
$('#importFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data.profile || !Array.isArray(data.incomes)) throw new Error('格式不符');
    loadState(data, '已匯入資料');
  } catch (err) {
    toast(`匯入失敗：${err.message}`);
  }
  e.target.value = '';
});
$('#sampleBtn').addEventListener('click', () => loadState(sampleState(), '已載入範例資料'));
$('#resetBtn').addEventListener('click', () => {
  const btn = $('#resetBtn');
  if (btn.dataset.armed) { loadState(emptyState(), '已清空'); delete btn.dataset.armed; btn.textContent = '清空全部'; return; }
  btn.dataset.armed = '1';
  btn.textContent = '再按一次確認清空';
  setTimeout(() => { delete btn.dataset.armed; btn.textContent = '清空全部'; }, 3000);
});

function loadState(data, msg) {
  replaceState(data);
  renderAll();
  updateQuotes(true);
  toast(msg);
}

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

function renderAll() {
  fillProfile();
  Object.keys(LISTS).forEach(renderList);
  renderLedger();
  recompute();
  scene.update(model);
  showQuoteStatus();
}

// ---------- 隱私遮罩：一鍵隱藏所有金額 ----------
function applyPrivacy() {
  document.body.classList.toggle('privacy', privacy.on);
  const btn = $('#privacyBtn');
  btn.textContent = privacy.on ? '🙈' : '👁';
  btn.title = privacy.on ? '顯示金額' : '隱藏金額';
  btn.setAttribute('aria-pressed', privacy.on);
}
$('#privacyBtn').addEventListener('click', () => {
  privacy.on = !privacy.on;
  localStorage.setItem('ro-privacy', privacy.on ? '1' : '0');
  applyPrivacy();
  renderAll();
});
applyPrivacy();

// ---------- 啟動 ----------
// 初次使用：名字＋年齡
function onboard() {
  const modal = $('#onboard'), form = $('#onboardForm');
  modal.hidden = false;
  form.elements.name.value = state.profile.name || '';
  form.elements.name.focus();
  form.onsubmit = (e) => {
    e.preventDefault();
    const base = form.elements.sample.checked ? sampleState() : JSON.parse(JSON.stringify(state));
    base.profile = { ...base.profile, name: form.elements.name.value.trim(), age: +form.elements.age.value, retireAge: +form.elements.retireAge.value };
    modal.hidden = true;
    loadState(base, `歡迎，${base.profile.name}！`);
  };
}

if (matchMedia('(max-width: 820px)').matches) { $('#panel').classList.add('collapsed'); syncOffset(); } // 手機先讓出畫面給 3D
renderAll();
if (needsOnboarding()) onboard();
updateQuotes(true);
setInterval(() => { if (!document.hidden) updateQuotes(true); }, 5 * 60 * 1000);
// 網址 #retire / #cashflow / #assets / #forecast 可直接開到指定視圖
const requestedMode = location.hash.slice(1);
if (modeButtons.some((b) => b.dataset.mode === requestedMode)) setMode(requestedMode);
