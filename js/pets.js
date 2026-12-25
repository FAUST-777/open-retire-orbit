// 貓狗紙娃娃：直接移植自「喵汪星人吸貓擼狗店」(meowoof-shop) 的 js/draw.js drawPet() 與 js/data.js 外觀選項
// 全部用 Canvas 程式繪製像素風貓狗，沒有外部圖檔。修改請盡量只動最下面的 petIcon()，方便日後跟原專案同步。
/* eslint-disable */
const OUT = '#3b2a35', EYE = '#1a1020';
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const R = Math.round;
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = amt < 0 ? 0 : 255, k = Math.abs(amt);
    r = R(r + (t - r) * k); g = R(g + (t - g) * k); b = R(b + (t - b) * k);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2); }
  function fs(c, fill, lw) { c.fillStyle = fill; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); } }

  // 像素化：透明度二值化、顏色量化成畫面裡最常見的 k 色（加上 keep 指定色）、可選外框
  function pixelize(c, o) {
    o = o || {};
    const x = c.getContext('2d'), w = c.width, h = c.height;
    const im = x.getImageData(0, 0, w, h), d = im.data;
    const bins = new Map();
    for (let i = 0; i < d.length; i += 4) {
      let a = d[i + 3];
      a = o.soft ? (a < 40 ? 0 : a < 200 ? 130 : 255) : (a < 110 ? 0 : 255);
      d[i + 3] = a;
      if (!a) continue;
      const k = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
      const b = bins.get(k);
      if (b) { b[0] += d[i]; b[1] += d[i + 1]; b[2] += d[i + 2]; b[3]++; } else bins.set(k, [d[i], d[i + 1], d[i + 2], 1]);
    }
    const pal = [...bins.values()].sort((a, b) => b[3] - a[3]).slice(0, o.k || 12).map(b => [b[0] / b[3], b[1] / b[3], b[2] / b[3]].map(R));
    (o.keep || []).forEach(hx => pal.push(hexRgb(hx)));
    const memo = new Map();
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const k = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      let best = memo.get(k);
      if (!best) {
        let bd = 1e9;
        for (const p of pal) { const e = (p[0] - d[i]) ** 2 * 2 + (p[1] - d[i + 1]) ** 2 * 3 + (p[2] - d[i + 2]) ** 2; if (e < bd) { bd = e; best = p; } }
        memo.set(k, best);
      }
      d[i] = best[0]; d[i + 1] = best[1]; d[i + 2] = best[2];
    }
    if (o.outline) {
      const A = new Uint8Array(w * h), oc = hexRgb(o.outline === true ? OUT : o.outline);
      for (let i = 0; i < w * h; i++) A[i] = d[i * 4 + 3];
      for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) {
        const i = y * w + x2;
        if (A[i]) continue;
        if ((x2 > 0 && A[i - 1]) || (x2 < w - 1 && A[i + 1]) || (y > 0 && A[i - w]) || (y < h - 1 && A[i + w])) {
          d[i * 4] = oc[0]; d[i * 4 + 1] = oc[1]; d[i * 4 + 2] = oc[2]; d[i * 4 + 3] = 255;
        }
      }
    }
    x.putImageData(im, 0, 0);
    return c;
  }
  // 裁掉透明邊再放大（給 HTML 圖示用）
  function cropScale(c, s) {
    const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3]) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < 0) return c.toDataURL();
    const w = x1 - x0 + 1, h = y1 - y0 + 1, o = mk(w * s, h * s), ox = o.getContext('2d');
    ox.imageSmoothingEnabled = false; ox.drawImage(c, x0, y0, w, h, 0, 0, w * s, h * s);
    return o.toDataURL();
  }


  function drawPet(c, p, x, y, s, mode) {
    const co = p.coat, vn = co.vn, base = co.b, dark = shade(base, -0.3), light = co.p || shade(base, 0.25);
    const lw = 1;
    c.save(); c.translate(x, y);
    let bob = 0;
    if (mode === 'walk') bob = -Math.abs(Math.sin(p.anim * 9)) * s * 0.15;
    if (mode === 'play') bob = -Math.abs(Math.sin(p.anim * 5)) * s * 0.35;
    if (mode === 'happy') bob = -Math.abs(Math.sin(p.anim * 7)) * s * 0.12;
    c.translate(0, R(bob));
    c.lineJoin = 'round'; c.lineCap = 'round';
    const sleep = mode === 'sleep', cat = p.species === 'cat';
    const sty = co.st || (cat ? 'std' : 'flop');
    // 第 8 輪品種：波斯（大圓臉、小耳、長毛）、暹羅（臉耳腳尾深色、藍眼）、柴犬（白臉頰胸、捲尾）、邊牧（白鼻樑白胸、半垂耳）、哈士奇（白臉罩、藍眼、立耳）
    const persian = cat && sty === 'persian', siam = cat && sty === 'siamese', shiba = !cat && sty === 'shiba', collie = !cat && sty === 'collie', husky = !cat && sty === 'husky';
    const fluffy = sty === 'fluffy' || persian, curl = !cat && (sty === 'curl' || shiba || husky), prick = !cat && sty !== 'flop' && !collie;
    const PT = '#4a3328', WH2 = '#fbf6ee', BLUE = '#3f9cf0';
    // 尾巴
    const wag = Math.sin(p.anim * (cat ? 3 : 14)) * s * (cat ? 0.12 : 0.15);
    c.beginPath();
    if (sleep) { c.moveTo(-s * 0.5, s * 0.45); c.quadraticCurveTo(-s * 0.85, s * 0.55, -s * 0.6, s * 0.65); }
    else if (cat) { c.moveTo(-s * 0.42, s * 0.35); c.quadraticCurveTo(-s * 0.95, s * 0.2 + wag, -s * 0.72, -s * 0.3 + wag); }
    else if (curl) { c.moveTo(-s * 0.4, s * 0.15); c.lineTo(-s * 0.5, s * 0.05); c.arc(-s * 0.5, -s * 0.16, s * 0.2, Math.PI / 2, Math.PI / 2 + Math.PI * 1.8); }
    else { c.moveTo(-s * 0.42, s * 0.2); c.quadraticCurveTo(-s * 0.7, s * 0.05, -s * 0.66 + wag, -s * 0.28); }
    const tw = fluffy ? 1.7 : 1;
    c.strokeStyle = OUT; c.lineWidth = s * (cat ? 0.3 : 0.34) * tw; c.stroke();
    c.strokeStyle = siam ? PT : vn || base; c.lineWidth = s * (cat ? 0.14 : 0.18) * tw; c.stroke();
    // 身體
    if (sleep) ell(c, 0, s * 0.38, s * 0.62, s * 0.3); else ell(c, -s * 0.05, s * 0.28, s * 0.48, s * 0.4);
    fs(c, base, lw);
    if (vn) {   // 拉莫鬍：背上一塊斑
      c.save(); if (sleep) ell(c, 0, s * 0.38, s * 0.62, s * 0.3); else ell(c, -s * 0.05, s * 0.28, s * 0.48, s * 0.4); c.clip();
      if (sleep) ell(c, -s * 0.25, s * 0.14, s * 0.32, s * 0.16); else ell(c, -s * 0.32, s * 0.0, s * 0.26, s * 0.2);
      c.fillStyle = vn; c.fill(); c.restore();
      if (sleep) ell(c, 0, s * 0.38, s * 0.62, s * 0.3); else ell(c, -s * 0.05, s * 0.28, s * 0.48, s * 0.4); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke();
    }
    if (co.sp) { c.fillStyle = co.sp; (sleep ? [[-0.3, 0.2], [0.1, 0.3], [0.35, 0.45]] : [[-0.44, 0.02], [-0.3, 0.32], [0.04, 0.44]]).forEach(([dx, dy]) => c.fillRect(R(dx * s), R(dy * s), 2, 2)); }
    if (co.tb) { c.fillStyle = co.tb; (sleep ? [-0.3, -0.05, 0.2] : [-0.46, -0.32]).forEach(dx => c.fillRect(R(dx * s), R(sleep ? s * 0.18 : -s * 0.04), 1, R(s * 0.36))); if (!sleep) c.fillRect(R(-s * 0.2), R(s * 0.5), R(s * 0.22), 1); }
    if (co.p && !sleep) { ell(c, s * 0.12, s * 0.36, s * 0.2, s * 0.24); c.fillStyle = light; c.fill(); }
    if ((shiba || collie || husky) && !sleep) { ell(c, s * 0.14, s * 0.34, s * 0.22, s * 0.27); c.fillStyle = WH2; c.fill(); }
    if (persian && !sleep) { ell(c, s * 0.16, s * 0.08, s * 0.3, s * 0.2); fs(c, base, lw); }   // 頸毛
    // 前腳
    if (!sleep) {
      const step = mode === 'walk' ? R(Math.sin(p.anim * 9) * s * 0.1) : 0;
      const paw = siam ? PT : (collie || husky || shiba) ? WH2 : light;
      ell(c, s * 0.02 + step, s * 0.62, s * 0.14, s * 0.09); fs(c, paw, lw);
      ell(c, s * 0.3 - step, s * 0.62, s * 0.14, s * 0.09); fs(c, paw, lw);
    }
    // 頭
    const hx = sleep ? s * 0.32 : s * 0.2, hy = sleep ? s * 0.18 : -s * 0.24, hr = s * (persian ? 0.52 : 0.46);
    // 項圈（粉＝服務、綠＝結帳）在頭下面
    ell(c, hx - hr * 0.15, hy + hr * 0.92, hr * 0.62, hr * 0.26); c.fillStyle = p.collar || (p.role === 'service' ? '#ff4f9a' : '#22c06a'); c.fill();
    c.fillStyle = '#ffd34d'; c.fillRect(R(hx + hr * 0.15), R(hy + hr * 1.1), 1, 1);
    // 耳朵：貓 尖耳／折耳（矮、往前折）；狗 立耳／捲尾＝三角立耳
    const EARS = cat && sty === 'fold' ? null
      : persian ? [[[-0.78, -0.42], [-0.66, -1.02], [-0.22, -0.82]], [[0.26, -0.86], [0.62, -1.0], [0.76, -0.4]]]
      : collie ? [[[-0.8, -0.3], [-0.64, -1.0], [-0.12, -0.78]], [[0.12, -0.84], [0.56, -1.02], [0.8, -0.3]]]
      : cat ? [[[-0.74, -0.38], [-0.6, -1.25], [-0.06, -0.82]], [[0.14, -0.86], [0.64, -1.22], [0.78, -0.34]]]
      : prick ? [[[-0.8, -0.3], [-0.62, -1.15], [-0.1, -0.78]], [[0.12, -0.84], [0.62, -1.12], [0.82, -0.3]]] : null;
    if (EARS) {
      EARS.forEach(tri => {
        c.beginPath(); tri.forEach(([ax, ay], i) => (i ? c.lineTo : c.moveTo).call(c, hx + ax * hr, hy + ay * hr)); c.closePath(); fs(c, siam ? PT : vn || base, lw);
        // 邊牧：耳尖往前折
        if (collie) { ell(c, hx + tri[1][0] * hr + hr * 0.14, hy + tri[1][1] * hr + hr * 0.2, hr * 0.17, hr * 0.12, 0.5); fs(c, base, lw); }
      });
    }
    ell(c, hx, hy, hr, hr * 0.92); fs(c, base, lw);
    if (co.p2) { c.save(); ell(c, hx, hy, hr, hr * 0.92); c.clip(); ell(c, hx - hr * 0.45, hy - hr * 0.55, hr * 0.6, hr * 0.5); c.fillStyle = co.p2; c.fill(); c.restore(); ell(c, hx, hy, hr, hr * 0.92); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); }
    if (vn) {   // 拉莫鬍：頭罩蓋到眼睛、額頭一道白線往下接白口鼻
      c.save(); ell(c, hx, hy, hr, hr * 0.92); c.clip();
      ell(c, hx - hr * 0.1, hy - hr * 0.5, hr * 1.2, hr * 0.62); c.fillStyle = vn; c.fill();
      c.fillStyle = base; c.fillRect(R(hx + hr * 0.36), R(hy - hr * 0.95), 1, R(hr * 1.0));
      c.restore(); ell(c, hx, hy, hr, hr * 0.92); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke();
    }
    if (cat && sty === 'fold') { [[-0.42, -0.8, 0.5], [0.38, -0.84, -0.5]].forEach(([dx, dy, rot]) => { ell(c, hx + dx * hr, hy + dy * hr, hr * 0.3, hr * 0.17, rot); fs(c, vn || dark, lw); }); }
    if (fluffy) { [[-0.92, 0.25], [-0.82, 0.55]].forEach(([dx, dy]) => { ell(c, hx + dx * hr, hy + dy * hr, hr * 0.22, hr * 0.16); fs(c, base, lw); }); }
    if (co.tb) { c.fillStyle = co.tb; c.fillRect(R(hx - hr * 0.15), R(hy - hr * 0.85), 1, 2); c.fillRect(R(hx + hr * 0.2), R(hy - hr * 0.9), 1, 2); }
    if (!cat && !prick) {
      ell(c, hx - hr * 0.64, hy - hr * 0.02, hr * 0.28, hr * 0.58, 0.35); fs(c, dark, lw);
      ell(c, hx + hr * 0.52, hy - hr * 0.44, hr * 0.2, hr * 0.34, -0.6); fs(c, dark, lw);
    }
    // 品種臉部花紋（畫在頭裡面）
    if (siam || shiba || collie || husky || persian) {
      c.save(); ell(c, hx, hy, hr, hr * 0.92); c.clip();
      if (siam) { ell(c, hx + hr * 0.4, hy + hr * 0.15, hr * 0.62, hr * 0.55); c.fillStyle = PT; c.fill(); }
      if (shiba) { ell(c, hx + hr * 0.45, hy + hr * 0.5, hr * 0.7, hr * 0.42); c.fillStyle = WH2; c.fill(); c.fillRect(R(hx + hr * 0.08), R(hy - hr * 0.42), 1, 1); c.fillRect(R(hx + hr * 0.56), R(hy - hr * 0.44), 1, 1); }
      if (husky) {
        ell(c, hx + hr * 0.4, hy + hr * 0.45, hr * 0.85, hr * 0.5); c.fillStyle = WH2; c.fill();
        c.fillRect(R(hx + hr * 0.36), R(hy - hr * 0.95), 1, R(hr * 0.9));   // 額頭白線
        c.fillRect(R(hx + hr * 0.04), R(hy - hr * 0.46), 2, 1); c.fillRect(R(hx + hr * 0.52), R(hy - hr * 0.48), 2, 1);   // 白眉
      }
      if (collie) { c.fillStyle = WH2; c.fillRect(R(hx + hr * 0.3), R(hy - hr * 1.0), 2, R(hr * 1.0)); ell(c, hx + hr * 0.5, hy + hr * 0.45, hr * 0.5, hr * 0.38); c.fill(); }
      c.restore();
      if (persian) { [[-0.98, 0.22], [-0.9, 0.58], [0.98, 0.5]].forEach(([dx, dy]) => { ell(c, hx + dx * hr, hy + dy * hr, hr * 0.24, hr * 0.17); fs(c, base, lw); }); }
      ell(c, hx, hy, hr, hr * 0.92); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke();
    }
    if (persian) { ell(c, hx + hr * 0.5, hy + hr * 0.3, hr * 0.3, hr * 0.22); c.fillStyle = light; c.fill(); }   // 扁臉：口鼻小、靠內
    else if (!cat || co.p) { ell(c, hx + hr * 0.45, hy + hr * 0.36, hr * (cat ? 0.34 : 0.42), hr * 0.28); c.fillStyle = siam ? shade(PT, 0.15) : (shiba || husky || collie) ? WH2 : cat ? light : (co.p || shade(base, 0.35)); c.fill(); }
    if (vn) { c.fillStyle = vn; c.fillRect(R(hx + hr * 0.5), R(hy + hr * 0.34), 2, 1); c.fillRect(R(hx + hr * 0.84), R(hy + hr * 0.34), 1, 1); }   // 嘴邊拉莫鬍
    // 鼻子、眼睛：對齊像素
    c.fillStyle = cat ? '#ff6f9f' : EYE;
    c.fillRect(R(hx + hr * 0.78), R(hy + hr * 0.12), 1, 1);
    c.fillStyle = siam || husky ? BLUE : EYE;
    [[hx + hr * 0.12, hy - hr * 0.2], [hx + hr * 0.58, hy - hr * 0.22]].forEach(([ex, ey]) => {
      const X = R(ex), Y = R(ey);
      if (sleep) c.fillRect(X - 1, Y + 1, 2, 1);
      else if (mode === 'happy' || mode === 'eat') { c.fillRect(X - 1, Y + 1, 1, 1); c.fillRect(X, Y, 1, 1); c.fillRect(X + 1, Y + 1, 1, 1); }
      else c.fillRect(X, Y, 1, 2); // 方形黑點眼
    });
    c.restore();
  }

  // ---- 外觀選項 ----
  export const PET_STYLES = {
    // 第 8 輪：品種（cid＝選品種時預設的毛色，花紋由品種本身畫）
    cat: [{ id: 'std', name: '尖耳' }, { id: 'fold', name: '折耳' }, { id: 'fluffy', name: '長毛' },
      { id: 'persian', name: '波斯貓', cid: 'white', breed: true }, { id: 'siamese', name: '暹羅貓', cid: 'cream', breed: true }],
    dog: [{ id: 'flop', name: '垂耳' }, { id: 'prick', name: '立耳' }, { id: 'curl', name: '捲尾' },
      { id: 'shiba', name: '柴犬', cid: 'tan', breed: true }, { id: 'collie', name: '邊境牧羊', cid: 'black', breed: true }, { id: 'husky', name: '哈士奇', cid: 'gray', breed: true }],
  };
  export const COAT_COLORS = [
    { id: 'orange', name: '橘', b: '#f0a050' }, { id: 'white', name: '白', b: '#f4f1ea' }, { id: 'black', name: '黑', b: '#34343c' },
    { id: 'gray', name: '灰', b: '#9aa3ad' }, { id: 'cream', name: '奶油', b: '#f3dfb8' }, { id: 'brown', name: '咖啡', b: '#8a5a3a' },
    { id: 'gold', name: '金', b: '#e8c07a' }, { id: 'tan', name: '柴色', b: '#e39a4f' },
    { id: 'pink', name: '星雲粉', b: '#f39ac0' }, { id: 'blue', name: '宇宙藍', b: '#7fa8e8' }, { id: 'mint', name: '外星綠', b: '#8fd8b0' },
  ];
  export const PATTERNS = [
    { id: 'solid', name: '純色' }, { id: 'belly', name: '白肚' }, { id: 'cap', name: '頭斑' },
    { id: 'spots', name: '斑點' }, { id: 'tabby', name: '虎斑' }, { id: 'calico', name: '三花' }, { id: 'mous', name: '拉莫鬍' },
  ];
  const lum = hex => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  const darker = (hex, a) => { const n = parseInt(hex.slice(1), 16); const f = v => Math.round(v * (1 - a)).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); };
  // 依選項組出 coat（draw.js 認得的欄位：b 主色、p 肚子、p2 頭斑、sp 斑點、tb 虎斑條紋、st 樣式）
  export function makeCoat(species, sel) {
    const col = COAT_COLORS.find(c => c.id === sel.cid) || COAT_COLORS[0];
    const b = col.b, light = lum(b) > 0.75, accent = light ? '#3a3236' : '#f6f1e8';
    const co = { b, cid: col.id, pat: sel.pat || 'solid', st: sel.st || PET_STYLES[species][0].id };
    if (co.pat === 'belly') co.p = light ? '#e8d6b8' : '#fbf6ee';
    if (co.pat === 'cap') co.p2 = accent;
    if (co.pat === 'spots') co.sp = accent;
    if (co.pat === 'tabby') co.tb = darker(b, 0.5);
    if (co.pat === 'calico') { co.p = '#fbf6ee'; co.p2 = col.id === 'orange' ? '#34343c' : '#f0a050'; co.sp = '#34343c'; }
    // 第 26 輪：拉莫鬍（白底＋選的顏色當頭罩/耳朵/背斑/尾巴/嘴邊鬍子，額頭留白線；選白色就用橘）
    if (co.pat === 'mous') { co.b = '#f4f1ea'; co.vn = col.id === 'white' ? '#f0a050' : col.b; }
    return co;
  }

// ---------- Retire Orbit 介面 ----------
// pet = { species: 'cat'|'dog', st, cid, pat }；collar = 項圈顏色（用項目顏色）
const T = 28, SW = 32, SH = 40, SAX = 16, SAY = 27;
const iconCache = new Map();
export function petIcon(pet, collar = '#00f0ff', scale = 3) {
  if (!pet || !pet.species) return '';
  const key = JSON.stringify([pet.species, pet.st, pet.cid, pet.pat, collar, scale]);
  if (iconCache.has(key)) return iconCache.get(key);
  const coat = makeCoat(pet.species, pet);
  const c = mk(SW, SH);
  drawPet(c.getContext('2d'), { species: pet.species, coat, collar, anim: 0 }, SAX, SAY, R(T * 0.36), 'sit');
  pixelize(c, { k: 13, keep: [EYE, OUT, '#4a3328', '#fbf6ee', '#3f9cf0', collar].concat([coat.tb, coat.sp, coat.p2, coat.vn].filter(Boolean)) });
  const url = cropScale(c, scale);
  iconCache.set(key, url);
  return url;
}
export const SPECIES = [{ id: 'cat', name: '貓' }, { id: 'dog', name: '狗' }];
export const defaultPet = (species) => ({ species, st: PET_STYLES[species][0].id, cid: species === 'cat' ? 'orange' : 'tan', pat: 'solid' });
