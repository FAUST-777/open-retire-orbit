// Three.js 3D 場景：黑底 + 霓虹發光（Bloom），三種視圖模式
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { fmtShort, fmtShortP } from './calc.js';
import { petIcon } from './pets.js';

// 項目上的貓狗標籤（顏色＝項圈）
const petImg = (pet, hex) => (pet ? `<img class="pet" src="${petIcon(pet, typeof hex === 'string' ? hex : '#00f0ff')}" alt="">` : '');

export const NEON = {
  cyan: 0x00f0ff, magenta: 0xff2bd6, lime: 0x39ff14,
  amber: 0xffb800, violet: 0x8a5cff, red: 0xff3860,
};
const PALETTE = [NEON.cyan, NEON.magenta, NEON.lime, NEON.amber, NEON.violet, 0x00ffa3, 0xff7a00, 0x4d7cff];

// 每個模式的鏡頭位置
const CAMERA = {
  assets:   { pos: [0, 7, 15], target: [0, 2, 0] },
  cashflow: { pos: [0, 6, 16], target: [0, 2, 0] },
  retire:   { pos: [0, 6, 22], target: [0, 3, 0] },
};

export function createScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.appendChild(renderer.domElement);

  const labels = new CSS2DRenderer();
  labels.domElement.className = 'label-layer';
  container.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.028);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 300);
  camera.position.set(...CAMERA.assets.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.35;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 6;
  controls.maxDistance = 70;
  controls.target.set(...CAMERA.assets.target);
  // 使用者拖曳時暫停自轉，放開 4 秒後恢復
  let resumeTimer;
  controls.addEventListener('start', () => { controls.autoRotate = false; clearTimeout(resumeTimer); });
  controls.addEventListener('end', () => { resumeTimer = setTimeout(() => (controls.autoRotate = true), 4000); });

  scene.add(new THREE.AmbientLight(0x223344, 1.2));
  const key = new THREE.PointLight(NEON.cyan, 40, 50); key.position.set(6, 10, 8); scene.add(key);
  const rim = new THREE.PointLight(NEON.magenta, 30, 50); rim.position.set(-8, 6, -6); scene.add(rim);

  // 霓虹地板格線
  const grid = new THREE.GridHelper(80, 80, NEON.cyan, 0x07323a);
  grid.material.transparent = true;
  grid.material.opacity = 0.35;
  scene.add(grid);

  // 星點背景
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(1800 * 3);
  for (let i = 0; i < 1800; i++) {
    const r = 50 + Math.random() * 60, t = Math.random() * Math.PI * 2, u = Math.random() * 0.9 + 0.05;
    starPos.set([r * Math.cos(t) * Math.sin(u * Math.PI), r * Math.cos(u * Math.PI) + 10, r * Math.sin(t) * Math.sin(u * Math.PI)], i * 3);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x66ccff, size: 0.18, transparent: true, opacity: 0.7 })));

  // 後製發光
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.45, 0.4, 0.35);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const content = new THREE.Group();
  scene.add(content);

  let mode = 'assets';
  let model = null;
  let camTween = null;
  let offsetX = 0, offsetY = 0; // 面板佔掉的寬／高，畫面中心推開一半

  // 直式螢幕（手機）把鏡頭拉遠，避免柱子跑出畫面
  const distScale = () => (camera.aspect < 1.2 ? Math.min(1.75, 1.2 / camera.aspect) : 1);
  function presetPos(m) {
    const t = new THREE.Vector3(...CAMERA[m].target);
    return new THREE.Vector3(...CAMERA[m].pos).sub(t).multiplyScalar(distScale()).add(t);
  }

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (offsetX || offsetY) camera.setViewOffset(w, h, -offsetX / 2, offsetY / 2, w, h);
    else camera.clearViewOffset();
    renderer.setSize(w, h);
    labels.setSize(w, h);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();
  camera.position.copy(presetPos('assets'));

  // ---------- 共用元件 ----------
  function clear() {
    content.traverse((o) => {
      o.geometry?.dispose();
      if (o.material) [].concat(o.material).forEach((m) => m.dispose());
      if (o.isCSS2DObject) o.element.remove();
    });
    content.clear();
  }

  function label(text, pos, cls = '') {
    const el = document.createElement('div');
    el.className = `label3d ${cls}`;
    el.innerHTML = text;
    const obj = new CSS2DObject(el);
    obj.position.set(...pos);
    content.add(obj);
    return obj;
  }

  // h 為負數時柱子往地面以下長；edge 可指定邊框色（現金流用來區分收入／支出）
  function bar({ x = 0, z = 0, h, w = 0.8, color, edge, delay = 0, opacity = 0.85 }) {
    const height = Math.max(Math.abs(h), 0.05);
    const geo = new THREE.BoxGeometry(w, height, w);
    geo.translate(0, h < 0 ? -height / 2 : height / 2, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x050505, emissive: color, emissiveIntensity: 0.16,
      metalness: 0.4, roughness: 0.35, transparent: true, opacity,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: edge != null ? new THREE.Color(edge) : new THREE.Color(color).multiplyScalar(0.75), transparent: true, opacity: Math.min(1, opacity + 0.15) }));
    mesh.add(edges);
    mesh.position.set(x, 0, z);
    mesh.scale.y = 0.001;
    mesh.userData.grow = { start: performance.now() + delay, dur: 900 };
    content.add(mesh);
    return mesh;
  }

  function line(points, color, opacity = 1) {
    const geo = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p)));
    const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
    content.add(l);
    return l;
  }

  function ring(radius, color) {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.03, 8, 128),
      new THREE.MeshBasicMaterial({ color })
    );
    m.rotation.x = Math.PI / 2;
    m.position.y = 0.02;
    content.add(m);
    return m;
  }

  function empty(msg) {
    label(msg, [0, 2, 0], 'empty');
  }

  // ---------- 資產水流：每個項目底部冒出水波，水滴沿地面流進中間球體 ----------
  // 柔邊圓點貼圖（水滴），所有水流共用一張
  const dropTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const CORE_IN = new THREE.Vector3(0, 0.95, 0); // 球體底部入水口

  function assetFlow(x, z, color, share) {
    const col = new THREE.Color(color);
    // 路徑：從柱底沿地面流向中心，最後往上匯入球體
    const curve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(x * 0.9, 0.04, z * 0.9),
      new THREE.Vector3(x * 0.5, 0.03, z * 0.5),
      new THREE.Vector3(x * 0.12, 0.15, z * 0.12),
      CORE_IN,
    );
    // 淡淡的水道
    const channel = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 48, 0.05, 6, false),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    content.add(channel);

    // 水滴粒子：資產佔比越大，水量越多、流得越快
    const n = Math.round(16 + share * 70);
    const speed = 0.16 + share * 0.22;
    const pos = new Float32Array(n * 3), cols = new Float32Array(n * 3);
    const seeds = Array.from({ length: n }, () => ({ ph: Math.random(), side: Math.random() * 2 - 1, wob: Math.random() * Math.PI * 2, sp: 0.8 + Math.random() * 0.4 }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const drops = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.22, map: dropTex, vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    }));
    // 水流的橫向方向（垂直於流向、貼地）
    const across = new THREE.Vector3(-z, 0, x).normalize();
    const p = new THREE.Vector3();
    drops.userData.tick = (sec) => {
      seeds.forEach((s, i) => {
        const t = (s.ph + sec * speed * s.sp) % 1;
        curve.getPoint(t, p);
        const spread = 0.28 * (1 - t) * (1 - t); // 越靠近球體水流越收束
        const w = s.side * spread + Math.sin(sec * 3 + s.wob + t * 9) * 0.04 * (1 - t);
        pos[i * 3] = p.x + across.x * w;
        pos[i * 3 + 1] = p.y + Math.abs(Math.sin(sec * 4 + s.wob)) * 0.05 * (1 - t);
        pos[i * 3 + 2] = p.z + across.z * w;
        const fade = Math.sin(Math.PI * Math.min(1, t * 1.15)); // 出水、入球時淡入淡出
        cols[i * 3] = col.r * fade; cols[i * 3 + 1] = col.g * fade; cols[i * 3 + 2] = col.b * fade;
      });
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    };
    content.add(drops);

    // 柱底水波：兩圈交錯往外擴散、變淡
    [0, 0.5].forEach((lag) => {
      const ripple = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.5, 40).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      ripple.position.set(x, 0.03, z);
      ripple.userData.tick = (sec) => {
        const k = (sec * 0.6 + lag + share) % 1;
        ripple.scale.setScalar(1 + k * 1.6);
        ripple.material.opacity = 0.55 * (1 - k);
      };
      content.add(ripple);
    });
  }

  // ---------- 模式：資產配置 ----------
  function buildAssets(m) {
    const items = [
      ...m.holdings.filter((h) => h.valueTWD > 0).map((h) => ({
        name: h.ticker, value: h.valueTWD, pet: h.pet, hex: h.color,
        color: h.color || (h.market === 'US' ? NEON.cyan : NEON.magenta),
        sub: h.live ? `${h.pnlPct >= 0 ? '▲' : '▼'} ${Math.abs(h.pnlPct).toFixed(1)}%` : '未報價',
        up: h.pnlPct >= 0,
      })),
    ];
    m.accounts.filter((a) => a.twd > 0).forEach((a) => items.push({ name: a.name || '存款', value: a.twd, pet: a.pet, hex: a.color, color: a.color || NEON.lime, sub: '', up: true }));
    if (!items.length) return empty('到「投資」新增持股或現金');

    const max = Math.max(...items.map((i) => i.value));
    const total = items.reduce((t, i) => t + i.value, 0) || 1;
    const radius = Math.max(3.2, items.length * 0.75);
    ring(radius, NEON.cyan);
    ring(radius + 0.6, NEON.violet);
    items.forEach((it, i) => {
      const a = (i / items.length) * Math.PI * 2;
      const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
      const h = (it.value / max) * 6;
      bar({ x, z, h, color: it.color, delay: i * 80 });
      assetFlow(x, z, it.color, it.value / total);
      const share = ((it.value / m.netWorth) * 100).toFixed(1);
      label(`${petImg(it.pet, it.hex)}<b>${it.name}</b><span>${fmtShortP(it.value)} · ${share}%</span>${it.sub ? `<i class="${it.up ? 'up' : 'down'}">${it.sub}</i>` : ''}`,
        [x, h + (it.pet ? 1.3 : 0.7), z]);
    });
    // 中心核心：淨資產
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.9, 1),
      new THREE.MeshBasicMaterial({ color: NEON.cyan, wireframe: true })
    );
    core.position.y = 1.6;
    core.userData.spin = true;
    content.add(core);
    // 球體內的光核：水流匯入時輕輕脈動
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 24, 16),
      new THREE.MeshBasicMaterial({ color: NEON.cyan, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.position.y = 1.6;
    glow.userData.tick = (sec) => {
      const k = 0.5 + 0.5 * Math.sin(sec * 2.4);
      glow.scale.setScalar(0.85 + k * 0.25);
      glow.material.opacity = 0.22 + k * 0.2;
    };
    content.add(glow);
    label(`<small>淨資產</small><b class="big">${fmtShortP(m.netWorth)}</b>`, [0, 3.1, 0], 'core');
  }

  // 區域底座：半透明色塊＋發光外框，讓收入／支出／結餘一眼分得開
  function zonePad(x0, x1, color, depth = 2.4) {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    const geo = new THREE.PlaneGeometry(w, depth);
    geo.rotateX(-Math.PI / 2);
    const pad = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }));
    pad.position.set(cx, 0.015, 0);
    content.add(pad);
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color }));
    frame.position.copy(pad.position);
    content.add(frame);
  }

  // ---------- 模式：每月現金流（收入區｜支出區｜結餘區，三區分開） ----------
  function buildCashflow(m) {
    const inc = m.incomeBars, exp = m.expenseBars;
    if (!inc.length && !exp.length) return empty('到「收入／支出」新增項目');
    const max = Math.max(1, ...inc.map((c) => c.monthly), ...exp.map((c) => c.monthly), Math.abs(m.monthlyNet));
    const scale = (v) => (v / max) * 6;
    const gap = 1.3, pad = 0.75, zoneGap = 1.6;
    const zw = (n) => Math.max(1, n) * gap + pad * 2 - gap; // 區域寬
    const wInc = zw(inc.length), wExp = zw(exp.length), wNet = 2.6;
    let x = -(wInc + wExp + wNet + zoneGap * 2) / 2;
    const incSum = inc.reduce((t, c) => t + c.monthly, 0), expSum = exp.reduce((t, c) => t + c.monthly, 0);

    // 收入（綠框）、支出（粉框）：柱身沿用項目顏色，外框統一用區域顏色
    const zone = (list, w, zoneColor, cls, title, sum) => {
      const x0 = x, x1 = x + w;
      zonePad(x0, x1, zoneColor);
      list.forEach((c, i) => {
        const bx = x0 + pad + i * gap;
        const h = scale(c.monthly);
        bar({ x: bx, h, color: c.color || PALETTE[i % PALETTE.length], edge: zoneColor, delay: i * 70 });
        label(`${petImg(c.pet, c.color)}<b>${c.name}</b><span>${cls === 'inc' ? fmtShortP(c.monthly) : fmtShort(c.monthly)}</span>`, [bx, h + (c.pet ? 1.2 : 0.6), 0], `flow-${cls}`);
      });
      label(`<small>${title}</small><b>${cls === 'inc' ? fmtShortP(sum) : fmtShort(sum)}</b>`, [(x0 + x1) / 2, -0.15, 1.9], `zone ${cls}`);
      x = x1 + zoneGap;
    };
    zone(inc, wInc, NEON.lime, 'inc', '收入合計／月', incSum);
    zone(exp, wExp, NEON.magenta, 'exp', '支出合計／月', expSum);

    // 結餘獨立一區：正數往上、負數往地面以下長
    const net = m.monthlyNet, neg = net < 0;
    const netColor = neg ? NEON.red : NEON.cyan;
    const nx = x + wNet / 2;
    zonePad(x, x + wNet, netColor);
    const nh = scale(Math.abs(net));
    bar({ x: nx, w: 1.2, h: neg ? -nh : nh, color: netColor, edge: netColor });
    // 負數時畫一片水平面，柱子穿到底下更明顯
    if (neg) {
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(wNet, 2.4).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: NEON.red, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
      );
      water.position.set(nx, 0.02, 0);
      content.add(water);
    }
    label(`<small>每月結餘</small><b class="big">${fmtShort(net)}</b>`, [nx, neg ? 1.2 : nh + 1, 0], `core ${neg ? 'neg' : ''}`);
    if (neg) label(`<i>▼ 入不敷出 ${fmtShort(-net)}</i>`, [nx, -nh - 0.5, 0], 'axis neg');
    label('<small>收入 − 支出</small>', [nx, -0.15, 1.9], `zone ${neg ? 'neg' : 'net'}`);
  }

  // ---------- 模式：退休軌道 ----------
  function buildRetire(m) {
    const s = m.series;
    if (s.length < 2) return empty('到「退休」設定年齡');
    const maxBal = Math.max(m.fireTarget, ...s.map((p) => p.balance), 1);
    const W = 20;
    const X = (i) => -W / 2 + (i / (s.length - 1)) * W;
    const Y = (v) => (Math.max(v, 0) / maxBal) * 7;

    // 每年一根細柱 → 立體面積
    s.forEach((p, i) => {
      bar({ x: X(i), z: 0, w: Math.min(0.35, (W / s.length) * 0.7), h: Y(p.balance), color: p.retired ? NEON.amber : NEON.cyan, delay: i * 15, opacity: 0.3 });
    });
    // 發光軌跡管線
    const pts = s.map((p, i) => new THREE.Vector3(X(i), Y(p.balance) + 0.08, 0));
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), s.length * 6, 0.06, 8, false),
      new THREE.MeshBasicMaterial({ color: 0x7fe9f5 })
    );
    content.add(tube);

    // 財務自由目標線
    const ty = Y(m.fireTarget);
    line([[-W / 2 - 0.5, ty, 0], [W / 2 + 0.5, ty, 0]], NEON.magenta);
    line([[-W / 2 - 0.5, ty, -1.5], [W / 2 + 0.5, ty, -1.5]], NEON.magenta, 0.3);
    label(`<small>財務自由目標</small><b>${fmtShort(m.fireTarget)}</b>`, [W / 2 + 1.2, ty, 0], 'target');

    // 退休年齡標記
    const ri = s.findIndex((p) => p.retired);
    if (ri >= 0) {
      line([[X(ri), 0, 0], [X(ri), 8, 0]], NEON.amber, 0.8);
      label(`<small>${s[ri].age} 歲退休</small><b>${fmtShortP(s[ri].balance)}</b>`, [X(ri), 8.4, 0], 'retire');
    }
    if (m.fireAge != null) {
      const fi = s.findIndex((p) => p.age === m.fireAge);
      if (fi >= 0) label(`<small>財務自由</small><b>${m.fireAge} 歲</b>`, [X(fi), Y(s[fi].balance) + 1.2, 0], 'fire');
    }
    if (m.depleteAge != null) {
      const di = s.findIndex((p) => p.age === m.depleteAge);
      if (di >= 0) label(`<small>資金耗盡</small><b>${m.depleteAge} 歲</b>`, [X(di), 0.8, 0], 'danger');
    }
    // 年齡刻度
    s.forEach((p, i) => { if (p.age % 10 === 0) label(`${p.age}`, [X(i), -0.45, 0.8], 'axis'); });
  }

  const BUILDERS = { assets: buildAssets, cashflow: buildCashflow, retire: buildRetire };

  function rebuild() {
    clear();
    if (model) BUILDERS[mode](model);
  }

  // ---------- 動畫迴圈 ----------
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  renderer.setAnimationLoop((now) => {
    content.children.forEach((o) => {
      const g = o.userData.grow;
      if (g) {
        const t = Math.min(1, Math.max(0, (now - g.start) / g.dur));
        o.scale.y = Math.max(0.001, ease(t));
        if (t >= 1) delete o.userData.grow;
      }
      if (o.userData.spin) { o.rotation.y += 0.01; o.rotation.x += 0.004; }
      if (o.userData.tick) o.userData.tick(now / 1000);
    });
    if (camTween) {
      const t = Math.min(1, (now - camTween.start) / 1200), k = ease(t);
      camera.position.lerpVectors(camTween.fromPos, camTween.toPos, k);
      controls.target.lerpVectors(camTween.fromTarget, camTween.toTarget, k);
      if (t >= 1) camTween = null;
    }
    controls.update();
    composer.render();
    labels.render(scene, camera);
  });

  return {
    update(m) { model = m; rebuild(); },
    setMode(next) {
      if (!BUILDERS[next]) return;
      mode = next;
      camTween = {
        start: performance.now(),
        fromPos: camera.position.clone(), toPos: presetPos(next),
        fromTarget: controls.target.clone(), toTarget: new THREE.Vector3(...CAMERA[next].target),
      };
      rebuild();
    },
    setOffset(x, y = 0) { offsetX = x; offsetY = y; resize(); },
    get mode() { return mode; },
  };
}
