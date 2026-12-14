'use strict';
const APP_VERSION = 19;
/* ============ СПРАВОЧНИКИ ============ */
const CATS = [
  {id:'top',    name:'Верх'},      // футболки, майки, рубашки, блузки, свитера
  {id:'shirt',  name:'Пиджаки/кардиганы'}, // носятся только поверх верха (майки, футболки, рубашки) или платья
  {id:'bottom', name:'Низ'},       // брюки, джинсы, юбки
  {id:'dress',  name:'Платье'},    // платья, комбинезоны
  {id:'outer',  name:'Верхняя'},   // куртки, пальто, плащи
  {id:'shoes',  name:'Обувь'},
  {id:'bag',    name:'Сумка'},
  {id:'acc',    name:'Аксессуар'},
];
const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
const SEASONS = [{id:'summer',name:'Лето ☀️'},{id:'demi',name:'Весна/осень 🍂'},{id:'winter',name:'Зима ❄️'}];

// Поводы/ивенты. accept — какие метки вещей подходят; dress — тяга к платью (0..1);
// acc/bag — шанс добавить; neutral — бонус за спокойные цвета; accent — бонус за яркий акцент.
const OCCS = [
  {id:'casual', name:'Каждый день', accept:['casual','walk','office'], layer:.4, dress:.35, acc:.4, bag:.8, neutral:0,  accent:.5},
  {id:'office', name:'Офис',        accept:['office'],                 layer:.75, dress:.35, acc:.5, bag:1,  neutral:1.2, accent:0, outer:.5},
  {id:'party',  name:'Корпоратив',  accept:['party','date'],           layer:.35, dress:.7,  acc:1,  bag:1,  neutral:0,  accent:1},
  {id:'walk',   name:'Прогулка',    accept:['walk','casual','sport'],  layer:.35, dress:.25, acc:.3, bag:.6, neutral:0,  accent:.5},
  {id:'date',   name:'Свидание',    accept:['date','party','casual'],  layer:.4, dress:.6,  acc:.8, bag:1,  neutral:0,  accent:.8},
  {id:'sport',  name:'Спорт',       accept:['sport'],                  dress:0,   acc:0,  bag:.3, neutral:0,  accent:0},
  {id:'home',   name:'Дома',        accept:['home','casual','sport'],  layer:.2, dress:.2,  acc:0,  bag:0,  neutral:0,  accent:0, noOuter:true, noShoes:true},
];
const OCC = Object.fromEntries(OCCS.map(o => [o.id, o]));

// Палитра: эталонные оттенки для распознавания, нейтральный ли, тон (hue)
const COLORS = [
  {id:'black',  name:'чёрный',     hex:'#1d1d1f', protos:['#111111','#222222','#2b2b2b'], neutral:true},
  {id:'white',  name:'белый',      hex:'#f7f7f5', protos:['#fafafa','#eeeeee','#f3efe6'], neutral:true},
  {id:'gray',   name:'серый',      hex:'#9a9a9a', protos:['#555555','#808080','#a9a9a9','#c8c8c8'], neutral:true},
  {id:'beige',  name:'бежевый',    hex:'#d8c3a5', protos:['#d8c3a5','#e6d5b8','#c8b08c','#cbb89d'], neutral:true},
  {id:'brown',  name:'коричневый', hex:'#7b5236', protos:['#5c3a21','#7b5236','#8b5a2b','#a0522d'], neutral:true},
  {id:'navy',   name:'тёмно-синий',hex:'#1f2a48', protos:['#1f2a48','#14213d','#2c3e63'], neutral:true},
  {id:'denim',  name:'джинс',      hex:'#4a6b8f', protos:['#4a6b8f','#5b7ea6','#3b5675','#6f8fb3'], neutral:true},
  {id:'blue',   name:'синий',      hex:'#2f5bd3', protos:['#2f5bd3','#1e40af','#3b82f6'], hue:220},
  {id:'lblue',  name:'голубой',    hex:'#9cc7ec', protos:['#9cc7ec','#add8e6','#87ceeb'], hue:200},
  {id:'green',  name:'зелёный',    hex:'#3c8a4e', protos:['#3c8a4e','#2e7d32','#66bb6a','#1b5e20'], hue:130},
  {id:'olive',  name:'хаки/олива', hex:'#77723f', protos:['#77723f','#6b6b3a','#8a8456','#556b2f'], hue:70, softNeutral:true},
  {id:'red',    name:'красный',    hex:'#c62828', protos:['#c62828','#e53935','#b71c1c'], hue:0},
  {id:'burg',   name:'бордовый',   hex:'#6d1b2b', protos:['#6d1b2b','#800020','#5a1520'], hue:345},
  {id:'pink',   name:'розовый',    hex:'#ec9ab5', protos:['#ec9ab5','#f8bbd0','#e91e63','#f4a7b9'], hue:330},
  {id:'purple', name:'фиолетовый', hex:'#7b4fa6', protos:['#7b4fa6','#9c27b0','#b39ddb','#5e35b1'], hue:280},
  {id:'yellow', name:'жёлтый',     hex:'#f2c94c', protos:['#f2c94c','#fdd835','#ffeb99'], hue:50},
  {id:'orange', name:'оранжевый',  hex:'#e8843a', protos:['#e8843a','#fb8c00','#f4a261'], hue:28},
  {id:'print',  name:'принт/пёстрый', hex:'conic-gradient(#e53935,#fdd835,#43a047,#1e88e5,#8e24aa,#e53935)', protos:[]},
];
const COLOR = Object.fromEntries(COLORS.map(c => [c.id, c]));
const BG_LIB = 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm';

/* ============ БАЗА (IndexedDB) ============ */
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('wardrobe', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('items', {keyPath:'id'});
        d.createObjectStore('photos');
        d.createObjectStore('outfits', {keyPath:'id'});
        d.createObjectStore('kv');
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  tx(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode);
      const req = fn(t.objectStore(store));
      t.oncomplete = () => res(req ? req.result : undefined);
      t.onerror = () => rej(t.error);
    });
  },
  all(store)        { return this.tx(store, 'readonly', s => s.getAll()); },
  get(store, k)     { return this.tx(store, 'readonly', s => s.get(k)); },
  put(store, v, k)  { return this.tx(store, 'readwrite', s => k === undefined ? s.put(v) : s.put(v, k)); },
  del(store, k)     { return this.tx(store, 'readwrite', s => s.delete(k)); },
  clear(store)      { return this.tx(store, 'readwrite', s => s.clear()); },
};

/* ============ СОСТОЯНИЕ ============ */
const S = {
  items: [], outfits: [], saved: [], thumbs: new Map(),
  filter: 'all', occ: 'casual', seasonOverride: null,
  weather: null, current: null, locked: new Set(), shown: [],
  dislikes: new Set(), lastCat: 'top', chat: [],
};
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const daysAgo = iso => iso ? (Date.now() - new Date(iso).getTime()) / 864e5 : 999;
const autoCut = () => localStorage.getItem('autoCut') !== '0';
const itemById = id => S.items.find(i => i.id === id);

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2400);
}
const thumbUrl = id => S.thumbs.get(id) || '';

/* ============ ФОТО ============ */
function loadImage(blob) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Не удалось открыть фото')); };
    img.src = url;
  });
}
const W = img => img.naturalWidth || img.width, H = img => img.naturalHeight || img.height;
function resize(img, max, q) {
  const k = Math.min(1, max / Math.max(W(img), H(img)));
  const c = document.createElement('canvas'); c.width = Math.round(W(img) * k); c.height = Math.round(H(img) * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', q));
}
const hex2rgb = h => [1,3,5].map(i => parseInt(h.slice(i, i + 2), 16));
const dist = (a, b) => { const dr=a[0]-b[0], dg=a[1]-b[1], db=a[2]-b[2], rm=(a[0]+b[0])/2;
  return Math.sqrt((2+rm/256)*dr*dr + 4*dg*dg + (2+(255-rm)/256)*db*db); };
const PROTOS = COLORS.flatMap(c => c.protos.map(p => ({id:c.id, rgb:hex2rgb(p)})));

// Основной цвет вещи. Если есть прозрачность (вырезанный фон) — считаем только по вещи,
// иначе фон берём по краям кадра, а вещь — в центре.
function detectColor(src, withAlpha) {
  const N = 72, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d', {willReadFrequently:true}); g.drawImage(src, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data;
  const px = (x, y) => { const i = (y * N + x) * 4; return [d[i], d[i+1], d[i+2], d[i+3]]; };
  let bg = null;
  if (!withAlpha) {
    const border = []; for (let i = 0; i < N; i++) border.push(px(i,0), px(i,N-1), px(0,i), px(N-1,i));
    bg = [0,1,2].map(k => border.reduce((s, p) => s + p[k], 0) / border.length);
  }
  const votes = {}; let total = 0;
  const m = withAlpha ? 0 : 8;
  for (let y = m; y < N - m; y++) for (let x = m; x < N - m; x++) {
    const p = px(x, y);
    if (withAlpha ? p[3] < 160 : dist(p, bg) < 60) continue;
    const w = withAlpha ? 1 : 1.6 - Math.min(1.2, Math.hypot((x - N/2) / (N/2), (y - N/2) / (N/2)));
    let best = null, bd = 1e9;
    for (const pr of PROTOS) { const dd = dist(p, pr.rgb); if (dd < bd) { bd = dd; best = pr.id; } }
    votes[best] = (votes[best] || 0) + w; total += w;
  }
  const sorted = Object.entries(votes).sort((a, b) => b[1] - a[1]);
  if (!sorted.length) return 'gray';
  const strong = sorted.filter(([id, v]) => v / total > 0.14 && !COLOR[id].neutral);
  if (strong.length >= 3) return 'print';
  return sorted[0][0];
}

/* ---- Вырезание фона (нейросеть в браузере, бесплатно, работает офлайн после 1-й загрузки) ---- */
let bgLib = null;
async function removeBg(blob, onStatus) {
  if (!bgLib) { onStatus('Загружаю инструмент…'); bgLib = await import(BG_LIB); }
  const png = await bgLib.removeBackground(blob, {
    model: 'isnet_quint8',
    output: {format: 'image/png'},
    progress: (key, cur, total) => {
      if (key.startsWith('fetch') && total) onStatus(`Скачиваю нейросеть (1 раз): ${Math.round(cur / total * 100)}%`);
    },
  });
  onStatus('Вырезаю фон…');
  const img = await loadImage(png);
  // рамка вокруг вещи по непрозрачным пикселям
  const c = document.createElement('canvas'); c.width = W(img); c.height = H(img);
  const g = c.getContext('2d', {willReadFrequently:true}); g.drawImage(img, 0, 0);
  const a = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2)
    if (a[(y * c.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0 || y1 <= y0) throw new Error('Не нашёл вещь на фото');
  return frameOnWhite(c, x0, y0, x1, y1, detectColor(c, true));
}
// AI-фото уже на белом: обрезаем лишние белые поля, чтобы вещь плотно легла на «манекен»
async function trimWhite(blob) {
  const img = await loadImage(blob);
  const c = document.createElement('canvas'); c.width = W(img); c.height = H(img);
  const g = c.getContext('2d', {willReadFrequently:true}); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) {
    const i = (y * c.width + x) * 4;
    if (d[i] < 228 || d[i+1] < 228 || d[i+2] < 228) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 <= x0 || y1 <= y0) { x0 = 0; y0 = 0; x1 = c.width - 1; y1 = c.height - 1; }
  return frameOnWhite(c, x0, y0, x1, y1, detectColor(img, false));
}
// кладём область (x0..x1, y0..y1) холста на белый фон 3:4 с полями
async function frameOnWhite(c, x0, y0, x1, y1, color) {
  const bw = x1 - x0, bh = y1 - y0, pad = 0.08;
  let ow = bw * (1 + pad * 2), oh = bh * (1 + pad * 2);
  if (ow / oh > 3 / 4) oh = ow * 4 / 3; else ow = oh * 3 / 4;
  const k = Math.min(1, 1280 / oh);
  const o = document.createElement('canvas'); o.width = Math.round(ow * k); o.height = Math.round(oh * k);
  const og = o.getContext('2d'); og.fillStyle = '#fff'; og.fillRect(0, 0, o.width, o.height);
  og.drawImage(c, x0, y0, bw, bh, (o.width - bw * k) / 2, (o.height - bh * k) / 2, bw * k, bh * k);
  const full = await new Promise(r => o.toBlob(r, 'image/jpeg', .88));
  const thumb = await resize(await loadImage(full), 480, .8);
  return {full, thumb, color};
}

/* ============ ЗАГРУЗКА ============ */
async function loadAll() {
  S.items = (await DB.all('items')).map(i => ({...i, occ: (i.occ || []).map(o => o === 'work' ? 'office' : o === 'evening' ? 'party' : o)}));
  S.outfits = (await DB.all('outfits')).sort((a, b) => b.date.localeCompare(a.date) || b.ts - a.ts);
  S.dislikes = new Set((await DB.get('kv', 'dislikes')) || []);
  S.lastCat = (await DB.get('kv', 'lastCat')) || 'top';
  S.chat = (await DB.get('kv', 'chat')) || [];
  S.shown = (await DB.get('kv', 'shown')) || [];
  S.saved = ((await DB.get('kv', 'saved')) || []).filter(l => l.ids.some(id => S.items.some(i => i.id === id)));
  for (const it of S.items) {
    if (S.thumbs.has(it.id)) continue;
    const ph = await DB.get('photos', it.id);
    if (ph && ph.thumb) S.thumbs.set(it.id, URL.createObjectURL(ph.thumb));
  }
}

/* ============ ВКЛАДКИ ============ */
// ---- Шаг назад / вперёд ----
// На экране «Лук» листают подобранные образы, на остальных — экраны.
const NAV = {views: ['wardrobe'], vPos: 0, looks: [], lPos: -1};
function navPushView(v) {
  if (NAV.views[NAV.vPos] === v) return;
  NAV.views = NAV.views.slice(0, NAV.vPos + 1); NAV.views.push(v);
  if (NAV.views.length > 30) NAV.views.shift();
  NAV.vPos = NAV.views.length - 1;
}
function navPushLook(ids) {
  if (!ids) return;
  NAV.looks = NAV.looks.slice(0, NAV.lPos + 1); NAV.looks.push({ids: ids.slice(), occ: S.occ});
  if (NAV.looks.length > 40) NAV.looks.shift();
  NAV.lPos = NAV.looks.length - 1;
}
const curView = () => document.querySelector('.view.active')?.id.replace('view-', '');
function navStep(dir) {
  if (curView() === 'outfit' && NAV.looks.length) {
    const p = NAV.lPos + dir; if (p < 0 || p >= NAV.looks.length) return;
    NAV.lPos = p; const L = NAV.looks[p];
    S.current = L.ids.filter(itemById).length ? L.ids.filter(itemById) : null;
    S.occ = L.occ; S.locked.clear(); renderWeather(); renderOutfit(); if (S.build) renderPicker();
  } else {
    const p = NAV.vPos + dir; if (p < 0 || p >= NAV.views.length) return;
    NAV.vPos = p; showView(NAV.views[p], true);
  }
  updateNavBtns();
}
function updateNavBtns() {
  const onLooks = curView() === 'outfit' && NAV.looks.length;
  $('#btnBack').disabled = onLooks ? NAV.lPos <= 0 : NAV.vPos <= 0;
  $('#btnFwd').disabled = onLooks ? NAV.lPos >= NAV.looks.length - 1 : NAV.vPos >= NAV.views.length - 1;
  $('#btnBack').title = onLooks ? 'Предыдущий образ' : 'Шаг назад';
  $('#btnFwd').title = onLooks ? 'Следующий образ' : 'Шаг вперёд';
}

function showView(v, fromNav) {
  if (!fromNav) navPushView(v);
  document.querySelectorAll('.view').forEach(e => e.classList.toggle('active', e.id === 'view-' + v));
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  $('#title').textContent = {wardrobe:'Гардероб', outfit:'Что надеть', history:'Мои луки', chat:'Стилист'}[v];
  if (v === 'outfit') { ensureWeather(); if (!S.current) suggest(); else renderOutfit(); }
  if (v === 'history') renderHistory();
  if (v === 'wardrobe') renderWardrobe();
  if (v === 'chat') { ensureWeather(); renderChat(); }
  updateNavBtns();
}

/* ============ ГАРДЕРОБ ============ */
function renderWardrobe() {
  const counts = {}; S.items.forEach(i => counts[i.cat] = (counts[i.cat] || 0) + 1);
  $('#catFilter').innerHTML = [{id:'all', name:'Все', n:S.items.length}, ...CATS.map(c => ({...c, n:counts[c.id] || 0}))]
    .filter(c => c.id === 'all' || c.n)
    .map(c => `<button class="chip ${S.filter === c.id ? 'on' : ''}" data-f="${c.id}">${c.name} ${c.n}</button>`).join('');
  const ord = id => CATS.findIndex(c => c.id === id);
  const list = S.items.filter(i => S.filter === 'all' || i.cat === S.filter)
    .sort((a, b) => (ord(a.cat) - ord(b.cat)) || b.created - a.created);
  $('#emptyWardrobe').classList.toggle('hidden', S.items.length > 0);
  $('#grid').innerHTML = list.map(i => `<button class="cell" data-id="${i.id}">
      <img loading="lazy" src="${thumbUrl(i.id)}" alt="">
      <span class="dot" style="background:${COLOR[i.color]?.hex || '#ccc'}"></span></button>`).join('');
}

/* ============ ДОБАВЛЕНИЕ / РЕДАКТИРОВАНИЕ ============ */
let queue = [], queueTotal = 0;
// editing = {item, isNew, full, thumb, orig:{full,thumb,color}, previewUrl, photoChanged, busy}
let editing = null;

function startQueue(files) { queue = [...files]; queueTotal = queue.length; nextInQueue(); }
async function nextInQueue() {
  if (!queue.length) { renderWardrobe(); return; }
  const file = queue.shift();
  try {
    const img = await loadImage(file);
    const [full, thumb] = await Promise.all([resize(img, 1280, .85), resize(img, 480, .78)]);
    const color = detectColor(img, false);
    const item = {id: uid(), cat: S.lastCat, color, seasons: [], occ: [], note: '',
                  created: Date.now(), lastWorn: null, worn: 0};
    openItem({item, isNew: true, full, thumb, orig: {full, thumb, color}, photoChanged: true});
    // AI-улучшение само делает белый фон; если его нет — бесплатное вырезание.
    // Для авто-AI ждём выбора категории: даём 2 сек поправить, потом запускаем.
    if (IMG.enabled && IMG.cfg.auto) scheduleAutoEnhance();
    else if (autoCut()) cutCurrent();
  } catch (e) { toast(e.message); nextInQueue(); }
}

function setPreview(blob) {
  if (editing.previewUrl) URL.revokeObjectURL(editing.previewUrl);
  editing.previewUrl = URL.createObjectURL(blob);
  $('#itemPhoto').src = editing.previewUrl;
}
function setCutStatus(t) { $('#cutStatus').textContent = t || ''; $('#cutStatus').classList.toggle('hidden', !t); }

// Обработка фото — «задачи»: новая задача (AI или вырезание) отменяет текущую.
let jobSeq = 0;
function setBusy(ed, on) {
  ed.busy = on;
  if (editing !== ed) return;
  for (const b of ['#itemSave', '#btnCut', '#btnOrig']) $(b).disabled = !!on;
  $('#btnEnh').disabled = on === 'ai';
  if (!on) { setCutStatus(''); renderCutBtns(); }
}
async function runPhotoJob(kind, work) {
  const ed = editing; if (!ed) return;
  clearTimeout(autoTimer); ed.autoPending = false;
  const job = ++jobSeq; ed.job = job;
  setBusy(ed, kind);
  try {
    const r = await work(ed, t => { if (editing === ed && ed.job === job) setCutStatus(t); });
    if (editing !== ed || ed.job !== job) return;
    ed.full = r.full; ed.thumb = r.thumb; ed.photoChanged = true; ed.cut = kind;
    ed.item.color = r.color; setPreview(r.full); renderItemForm();
    if (kind === 'ai') toast('Готово ✨ Зажми фото, чтобы сравнить с оригиналом');
  } catch (e) {
    console.error(e);
    if (editing === ed && ed.job === job) toast(kind === 'ai' ? 'AI не смог: ' + e.message
      : 'Фон не вырезался: ' + (navigator.onLine ? e.message : 'нужен интернет для первой загрузки'));
  } finally {
    if (ed.job === job) setBusy(ed, false);
  }
}
function cutCurrent() {
  if (editing?.busy) return;
  return runPhotoJob('cut', (ed, status) => removeBg(ed.orig.full, status));
}
function enhanceCurrent() {
  if (!IMG.enabled) { toast('Вставь ключ Gemini: ⋯ → «Улучшение фото»'); return; }
  if (editing?.busy === 'ai') return;   // AI можно запустить поверх вырезания фона
  return runPhotoJob('ai', async (ed, status) => {
    status('✨ AI приводит фото в порядок… (~10–20 сек)');
    return trimWhite(await IMG.enhance(ed.orig.full, ed.item.cat));
  });
}
let autoTimer = null;
function scheduleAutoEnhance() {
  clearTimeout(autoTimer);
  const ed = editing;
  ed.autoPending = true;
  setCutStatus('Выбери категорию — через 2 сек AI приведёт фото в порядок');
  autoTimer = setTimeout(() => { if (editing === ed && !ed.busy && !ed.cut) enhanceCurrent(); }, 2000);
}
function restoreOrig() {
  const ed = editing; if (!ed || ed.busy) return;
  ed.full = ed.orig.full; ed.thumb = ed.orig.thumb; ed.item.color = ed.orig.color;
  ed.photoChanged = true; ed.cut = false; setPreview(ed.full); renderItemForm(); renderCutBtns();
}
function renderCutBtns() {
  $('#btnOrig').classList.toggle('hidden', !editing.cut);
  $('#btnCut').classList.toggle('hidden', !!editing.cut);
  $('#btnEnh').disabled = editing.busy === 'ai';
  $('#btnEnh').textContent = editing.cut === 'ai' ? '✨ Ещё вариант' : '✨ Улучшить (AI)';
}

function chipRow(el, list, selected, multi) {
  el.innerHTML = list.map(o => `<button class="chip ${(multi ? selected.includes(o.id) : selected === o.id) ? 'on' : ''}" data-v="${o.id}">${o.name}</button>`).join('');
}
function renderItemForm() {
  const it = editing.item;
  chipRow($('#itemCat'), CATS, it.cat, false);
  chipRow($('#itemSeason'), SEASONS, it.seasons, true);
  chipRow($('#itemOcc'), OCCS, it.occ, true);
  $('#itemColor').innerHTML = COLORS.map(c => `<button class="sw ${it.color === c.id ? 'on' : ''}" data-v="${c.id}" title="${c.name}" style="background:${c.hex}"></button>`).join('');
}
function openItem(ed) {
  editing = ed;
  setPreview(ed.full);
  setCutStatus('');
  $('#itemNote').value = ed.item.note || '';
  $('#itemDelete').classList.toggle('hidden', ed.isNew);
  $('#itemLook').classList.toggle('hidden', ed.isNew);
  $('#queueInfo').classList.toggle('hidden', !(ed.isNew && queueTotal > 1));
  $('#queueInfo').textContent = `Фото ${queueTotal - queue.length} из ${queueTotal}`;
  for (const b of ['#itemSave', '#btnCut', '#btnOrig', '#btnEnh']) $(b).disabled = false;
  renderItemForm(); renderCutBtns();
  if (!$('#dlgItem').open) $('#dlgItem').showModal();
}
function closeItem() {
  clearTimeout(autoTimer);
  if (editing?.previewUrl) URL.revokeObjectURL(editing.previewUrl);
  editing = null; $('#dlgItem').close();
}
async function saveItem() {
  const ed = editing, it = ed.item; it.note = $('#itemNote').value.trim();
  if (ed.photoChanged) it.photo = ed.cut || 'orig';
  await DB.put('items', it);
  if (ed.photoChanged) {
    await DB.put('photos', {full: ed.full, thumb: ed.thumb}, it.id);
    if (S.thumbs.has(it.id)) URL.revokeObjectURL(S.thumbs.get(it.id));
    S.thumbs.set(it.id, URL.createObjectURL(ed.thumb));
  }
  if (ed.isNew) {
    S.items.push(it); S.lastCat = it.cat; DB.put('kv', it.cat, 'lastCat'); toast('Сохранено ✓');
  } else S.items[S.items.findIndex(x => x.id === it.id)] = it;
  closeItem();
  if (ed.isNew) nextInQueue(); else renderWardrobe();
}
async function deleteItem() {
  const it = editing.item;
  if (!confirm('Удалить эту вещь?')) return;
  await DB.del('items', it.id); await DB.del('photos', it.id);
  S.items = S.items.filter(x => x.id !== it.id);
  URL.revokeObjectURL(S.thumbs.get(it.id)); S.thumbs.delete(it.id);
  S.locked.delete(it.id); S.current = null;
  closeItem(); renderWardrobe(); toast('Удалено');
}
async function editExisting(id) {
  const it = itemById(id); if (!it) return;
  const ph = await DB.get('photos', id);
  openItem({item: structuredClone(it), isNew: false, full: ph.full, thumb: ph.thumb,
            orig: {full: ph.full, thumb: ph.thumb, color: it.color}, photoChanged: false});
}

/* ============ ПОГОДА ============ */
const seasonFromTemp = t => t >= 18 ? 'summer' : t >= 7 ? 'demi' : 'winter';
const seasonFromMonth = () => { const m = new Date().getMonth(); return [11,0,1].includes(m) ? 'winter' : [5,6,7].includes(m) ? 'summer' : 'demi'; };
const currentSeason = () => S.seasonOverride || (S.weather ? seasonFromTemp(S.weather.t) : seasonFromMonth());
let weatherAsked = false;
function ensureWeather() {
  renderWeather();
  const cached = JSON.parse(localStorage.getItem('weather') || 'null');
  if (cached && Date.now() - cached.ts < 3 * 3600e3) { S.weather = cached; renderWeather(); return; }
  if (!navigator.geolocation || weatherAsked) return;
  weatherAsked = true;
  navigator.geolocation.getCurrentPosition(async pos => {
    try {
      const {latitude: la, longitude: lo} = pos.coords;
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la.toFixed(2)}&longitude=${lo.toFixed(2)}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1`);
      const j = await r.json();
      const mx = j.daily.temperature_2m_max[0], mn = j.daily.temperature_2m_min[0];
      S.weather = {t: Math.round(mx * 0.65 + mn * 0.35), mx: Math.round(mx), mn: Math.round(mn),
                   rain: j.daily.precipitation_probability_max[0] || 0, ts: Date.now()};
      localStorage.setItem('weather', JSON.stringify(S.weather));
      renderWeather();
      if (S.current && !S.seasonOverride && !S.locked.size) suggest();
    } catch { renderWeather(); }
  }, () => renderWeather(), {timeout: 10000, maximumAge: 6 * 3600e3});
}
function renderWeather() {
  const s = SEASONS.find(x => x.id === currentSeason()).name;
  let txt;
  if (S.seasonOverride) txt = `Сезон: <b>${s}</b> (вручную)`;
  else if (S.weather) txt = `Сегодня <b>${S.weather.mn}…${S.weather.mx}°</b>${S.weather.rain >= 50 ? ' ☔' : ''} → <b>${s}</b>`;
  else txt = `Сезон по календарю: <b>${s}</b>`;
  $('#weather').innerHTML = txt + ' <span style="float:right">сменить ›</span>';
  $('#occFilter').innerHTML = OCCS.map(o => `<button class="chip ${S.occ === o.id ? 'on' : ''}" data-o="${o.id}">${o.name}</button>`).join('');
}

/* ============ ПОДБОР ЛУКА (без AI, по правилам) ============ */
const pick = a => a[Math.floor(Math.random() * a.length)];
const pairKey = (a, b) => a < b ? a + '|' + b : b + '|' + a;
function pool(cat, season, occId) {
  const ev = OCC[occId];
  const all = S.items.filter(i => i.cat === cat);
  const bySeason = all.filter(i => !i.seasons.length || i.seasons.includes(season));
  const fit = bySeason.filter(i => !i.occ.length || i.occ.some(o => ev.accept.includes(o)));
  // для спорта/офиса не подсовываем вещи с чужими метками, для остальных — мягкий откат
  if (fit.length || ['sport','office','party'].includes(occId)) return fit;
  return bySeason;
}
function harmony(ids) {
  const cols = ids.map(id => COLOR[itemById(id)?.color]).filter(Boolean);
  const prints = cols.filter(c => c.id === 'print').length;
  const accents = [...new Set(cols.filter(c => !c.neutral && c.id !== 'print').map(c => c.id))];
  let s = 0;
  if (prints > 1) s -= 4;                 // два принта — перебор
  if (prints === 1) s += accents.length === 0 ? 2 : -1.5 * accents.length;
  const strict = accents.filter(id => !COLOR[id].softNeutral);
  if (strict.length === 0) s += 2;        // нейтральная база — всегда ок
  else if (strict.length === 1) s += 3;   // один акцент — идеально
  else if (strict.length === 2) {
    let d = Math.abs(COLOR[strict[0]].hue - COLOR[strict[1]].hue); d = Math.min(d, 360 - d);
    s += d < 45 ? 2 : (d > 140 ? 1 : -1.5);
  } else s -= 3;
  const uniq = new Set(cols.map(c => c.id));
  if (cols.length >= 3 && uniq.size === 1 && !['black','white'].includes(cols[0].id)) s -= 0.5;
  return {s, accents: strict.length + prints};
}
function scoreOutfit(ids, occId) {
  const ev = OCC[occId];
  const h = harmony(ids);
  let s = h.s;
  if (h.accents === 0) s += ev.neutral; else s += ev.accent - (occId === 'office' ? 1.2 * (h.accents - 1) : 0);
  for (const id of ids) {
    const it = itemById(id);
    if (S.locked.has(id)) continue;
    const d = daysAgo(it.lastWorn);
    if (d < 2) s -= 2.5; else if (d < 5) s -= 1.2; else if (d < 10) s -= .4;
    if (it.occ.includes(occId)) s += .8;
  }
  for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++)
    if (S.dislikes.has(pairKey(ids[a], ids[b]))) s -= 3;
  if (S.shown.includes(ids.slice().sort().join('|'))) s -= 8;
  s -= recentPenalty(ids);
  return s + Math.random() * 1.5;
}
// Разнообразие: каждая вещь из недавно показанных образов получает штраф — чем свежее показ, тем больше.
// История показов хранится между запусками, поэтому при новом открытии не начинается всё сначала.
function recentUse() {
  const m = new Map(), R = S.shown.slice(-12);
  R.forEach((look, k) => { const w = (k + 1) / R.length; for (const id of look.split('|')) m.set(id, (m.get(id) || 0) + w); });
  return m;
}
let _ru = null;
function recentPenalty(ids) {
  const m = _ru || recentUse(); let p = 0;
  for (const id of ids) if (!S.locked.has(id)) {
    const cat = itemById(id)?.cat, k = ['top','bottom','dress'].includes(cat) ? 2.6 : 1.4; // база лука важнее
    p += (m.get(id) || 0) * k;
  }
  return p;
}
function buildCandidate(season, occId) {
  const ev = OCC[occId];
  const L = [...S.locked].map(itemById).filter(Boolean);
  const lockedCat = c => L.find(i => i.cat === c);
  const P = c => lockedCat(c) ? [lockedCat(c)] : pool(c, season, occId);
  const out = [];
  const tops = P('top'), shirts = P('shirt'), bottoms = P('bottom'), dresses = P('dress');
  const canSplit = tops.length && bottoms.length;
  const layer = ev.layer || 0;
  let useDress;
  if (lockedCat('dress')) useDress = true;
  else if (lockedCat('top') || lockedCat('bottom')) useDress = false;
  else useDress = dresses.length && (!canSplit || Math.random() < ev.dress);
  if (useDress) {
    out.push(pick(dresses));
    // кардиган/пиджак поверх платья
    if (shirts.length && (lockedCat('shirt') || Math.random() < layer * .5)) out.push(pick(shirts));
  } else if (canSplit) {
    // пиджак/кардиган — только поверх верха
    out.push(pick(tops));
    if (shirts.length && (lockedCat('shirt') || Math.random() < layer)) out.push(pick(shirts));
    out.push(pick(bottoms));
  } else return null;
  const cold = season !== 'summer' || (S.weather && S.weather.mn < 14);
  const outers = P('outer');
  if (outers.length && !ev.noOuter && (lockedCat('outer') || cold || Math.random() < (ev.outer || 0))) out.push(pick(outers));
  if (!ev.noShoes) { const p = P('shoes'); if (p.length) out.push(pick(p)); }
  const bags = P('bag'); if (bags.length && (lockedCat('bag') || Math.random() < ev.bag)) out.push(pick(bags));
  const acc = P('acc'); if (acc.length && (lockedCat('acc') || Math.random() < ev.acc)) out.push(pick(acc));
  return out.map(i => i.id);
}
function remember(ids) {
  S.shown.push(ids.slice().sort().join('|')); if (S.shown.length > 30) S.shown.shift();
  DB.put('kv', S.shown, 'shown');
}
// Набираем разные варианты и берём не строго лучший, а случайный из лучших — так образы не залипают
function pickFrom(cands, score, top) {
  const seen = new Set(), list = [];
  for (const c of cands) { const k = c.slice().sort().join('|'); if (!seen.has(k)) { seen.add(k); list.push({c, s: score(c)}); } }
  if (!list.length) return null;
  list.sort((a, b) => b.s - a.s);
  const best = list.slice(0, top), w = best.map(x => Math.exp((x.s - best[0].s) / 1.2));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < best.length; i++) { r -= w[i]; if (r <= 0) return best[i].c; }
  return best[0].c;
}
function genCands(n) {
  const season = currentSeason(), out = [];
  for (let k = 0; k < n; k++) { const c = buildCandidate(season, S.occ); if (!c) break; out.push(c); }
  return out;
}
function suggest() {
  if (S.build) { renderOutfit(); return; } // в ручной сборке автоподбор не трогает образ
  _ru = recentUse();
  const best = pickFrom(genCands(300), c => scoreOutfit(c, S.occ), 6);
  _ru = null;
  S.current = best; if (best) { remember(best); navPushLook(best); }
  renderOutfit(); updateNavBtns();
}
// Рандом: без оценки сочетаемости, но вещи, которые недавно мелькали, идут в последнюю очередь
function randomize() {
  _ru = recentUse();
  const c = pickFrom(genCands(40), c => -recentPenalty(c) - (S.shown.includes(c.slice().sort().join('|')) ? 8 : 0) + Math.random(), 4);
  _ru = null;
  S.current = c; if (c) { remember(c); navPushLook(c); }
  renderOutfit(); updateNavBtns();
}
/* ---- Собрать лук самой: выбираешь вещи из гардероба, они ложатся в зону лука ---- */
let pickCat = 'all';
function setBuild(on) {
  S.build = on;
  $('#view-outfit').classList.toggle('building', on);
  $('#btnBuild').classList.toggle('on', on);
  $('#btnBuild').textContent = on ? '✓ Готово' : '✋ Собрать самой';
  $('#picker').classList.toggle('hidden', !on);
  $('#autoBtns').classList.toggle('hidden', on);
  $('#outfitHint').textContent = on
    ? 'Нажимай на вещи ниже — они добавятся в образ. Нажми ещё раз (или на вещь в образе), чтобы убрать.'
    : 'Нажми на вещь, чтобы закрепить её 📌 — остальное подберётся под неё.';
  if (on) { S.locked.clear(); S.current = []; renderPicker(); }
  else if (S.current?.length) navPushLook(S.current);
  else S.current = null;
  renderOutfit(); updateNavBtns();
}
function renderPicker() {
  const has = new Set(S.items.map(i => i.cat));
  $('#pickCats').innerHTML = [{id: 'all', name: 'Все'}, ...CATS.filter(c => has.has(c.id))]
    .map(c => `<button class="chip ${pickCat === c.id ? 'on' : ''}" data-pc="${c.id}">${c.name}</button>`).join('');
  const ord = id => CATS.findIndex(c => c.id === id);
  const sel = new Set(S.current || []);
  $('#pickGrid').innerHTML = S.items.filter(i => pickCat === 'all' || i.cat === pickCat)
    .sort((a, b) => (ord(a.cat) - ord(b.cat)) || b.created - a.created)
    .map(i => `<button class="cell ${sel.has(i.id) ? 'on' : ''}" data-id="${i.id}"><img loading="lazy" src="${thumbUrl(i.id)}" alt=""></button>`).join('')
    || '<p class="hint">Нет вещей</p>';
}
function togglePick(id) {
  const it = itemById(id); if (!it) return;
  let cur = (S.current || []).slice();
  if (cur.includes(id)) cur = cur.filter(x => x !== id);
  else {
    // одна вещь на категорию; платье заменяет верх+низ и наоборот
    cur = cur.filter(x => {
      const c = itemById(x)?.cat;
      return c !== it.cat && !(it.cat === 'dress' && ['top','bottom'].includes(c)) && !(c === 'dress' && ['top','bottom'].includes(it.cat));
    });
    cur.push(id);
  }
  S.current = cur;
  renderPicker(); renderOutfit();
}
function renderOutfit() {
  const el = $('#outfit');
  const hasBase = S.items.some(i => i.cat === 'dress') || (S.items.some(i => i.cat === 'top') && S.items.some(i => i.cat === 'bottom'));
  const off = !S.current?.length;
  ['#btnDislike', '#btnWear', '#btnSave'].forEach(b => $(b).disabled = off);
  updateSaveBtn();
  if (off && S.build) { el.innerHTML = '<div class="msg">Выбирай вещи ниже 👇</div>'; return; }
  if (off) {
    el.innerHTML = `<div class="msg">${hasBase
      ? `Для «${OCC[S.occ].name}» в этот сезон пока нечего подобрать.<br>Отметь у вещей повод «${OCC[S.occ].name}» или проверь сезоны.`
      : 'Добавь хотя бы одну вещь <b>Верх</b> и одну <b>Низ</b> (или <b>Платье</b>) — и я начну подбирать.'}</div>`;
    return;
  }
  el.innerHTML = renderBoard(S.current);
  layoutBoard();
}
// Раскладка «как на человеке»: находим вещь на фото (без белых полей) и ставим вещи вплотную:
// верх чуть заходит на пояс низа, обувь сразу под низом, верхняя одежда слева, сумка у бедра.
const BOX = new Map(); // id -> {x,y,w,h} в долях картинки
function contentBox(img) {
  const N = 120, k = N / Math.max(img.naturalWidth, img.naturalHeight);
  const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  const rows = new Array(h).fill(0), cols = new Array(w).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, mn = Math.min(d[i], d[i+1], d[i+2]), mx = Math.max(d[i], d[i+1], d[i+2]);
    // вещь = заметно темнее фона ИЛИ цветная; светло-серая тень (мягкая, без цвета) — не вещь
    if (mn < 214 || (mx - mn > 16 && mn < 246)) { rows[y]++; cols[x]++; }
  }
  const edge = (arr, need) => { let a = 0, b = arr.length - 1; while (a < b && arr[a] < need) a++; while (b > a && arr[b] < need) b--; return [a, b]; };
  const [y0, y1] = edge(rows, Math.max(2, w * .04)), [x0, x1] = edge(cols, Math.max(2, h * .04));
  if (y1 <= y0 || x1 <= x0) return {x: 0, y: 0, w: 1, h: 1};
  return {x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h};
}
// «реальная» ширина вещи (в условных метрах) — чтобы пропорции были как на человеке
const REAL_W = {top: .56, shirt: .62, bottom: .40, dress: .50, outer: .60, shoes: .26, bag: .30, acc: .16};
function renderBoard(ids) {
  const items = ids.map(itemById).filter(Boolean);
  return `<div class="board">${items.map(it => `<button class="piece ${S.locked.has(it.id) ? 'locked' : ''}" data-id="${it.id}" data-cat="${it.cat}" data-src="${thumbUrl(it.id)}" aria-label="${CAT[it.cat].name}">
     <img src="${thumbUrl(it.id)}" alt=""></button>`).join('')}</div>`;
}
let layoutSeq = 0;
// Вырезаем вещь для раскладки: обрезаем по краям вещи и делаем белый фон прозрачным
// (заливкой от краёв — белая вещь внутри контура не пропадает). Результат кэшируется.
const CUTS = new Map();
function cutPiece(im) {
  const k = Math.min(1, 600 / Math.max(im.naturalWidth, im.naturalHeight));
  const W0 = Math.round(im.naturalWidth * k), H0 = Math.round(im.naturalHeight * k);
  const b = contentBox(im);
  const cx = Math.max(0, Math.floor(b.x * W0) - 2), cy = Math.max(0, Math.floor(b.y * H0) - 2);
  const cw = Math.min(W0 - cx, Math.ceil(b.w * W0) + 4), ch = Math.min(H0 - cy, Math.ceil(b.h * H0) + 4);
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const g = c.getContext('2d', {willReadFrequently: true});
  g.drawImage(im, cx / k, cy / k, cw / k, ch / k, 0, 0, cw, ch);
  const id = g.getImageData(0, 0, cw, ch), d = id.data;
  const bgLike = i => { const mn = Math.min(d[i], d[i+1], d[i+2]), mx = Math.max(d[i], d[i+1], d[i+2]); return mn >= 236 && mx - mn < 14; };
  const seen = new Uint8Array(cw * ch), st = [];
  for (let x = 0; x < cw; x++) st.push(x, (ch - 1) * cw + x);
  for (let y = 0; y < ch; y++) st.push(y * cw, y * cw + cw - 1);
  while (st.length) {
    const p = st.pop(); if (seen[p]) continue; seen[p] = 1;
    if (!bgLike(p * 4)) continue;
    d[p * 4 + 3] = 0;
    const x = p % cw, y = (p / cw) | 0;
    if (x > 0) st.push(p - 1); if (x < cw - 1) st.push(p + 1); if (y > 0) st.push(p - cw); if (y < ch - 1) st.push(p + cw);
  }
  // мягкий край: полупрозрачность для светлых пикселей рядом с вырезанным фоном
  for (let p = 0; p < cw * ch; p++) {
    if (d[p * 4 + 3] === 0) continue;
    const x = p % cw, y = (p / cw) | 0;
    const near = (x > 0 && d[(p - 1) * 4 + 3] === 0) || (x < cw - 1 && d[(p + 1) * 4 + 3] === 0) || (y > 0 && d[(p - cw) * 4 + 3] === 0) || (y < ch - 1 && d[(p + cw) * 4 + 3] === 0);
    if (near) d[p * 4 + 3] = 150;
  }
  g.putImageData(id, 0, 0);
  return {url: c.toDataURL('image/png'), ar: ch / cw};
}
async function layoutBoard() {
  const board = $('#outfit .board'); if (!board) return;
  const seq = ++layoutSeq;
  const pieces = [...board.querySelectorAll('.piece')];
  await Promise.all(pieces.map(p => { const im = p.querySelector('img'); return im.complete ? 0 : im.decode().catch(() => 0); }));
  if (seq !== layoutSeq) return;
  const P = {};
  for (const p of pieces) {
    const im = p.querySelector('img');
    const key = p.dataset.id + '|' + p.dataset.src;
    if (!CUTS.has(key)) CUTS.set(key, cutPiece(im));
    const cut = CUTS.get(key);
    if (im.src !== cut.url) im.src = cut.url;
    // размер вещи в «метрах»: ширина по категории, высота — по пропорции вещи
    const w = REAL_W[p.dataset.cat] || .4;
    P[p.dataset.cat] = {el: p, w, h: w * cut.ar};
  }
  const BW = board.clientWidth, BH = board.clientHeight;
  // центральная колонка сверху вниз: (верх + низ) или платье, затем обувь — с нахлёстом, вплотную
  const col = [];
  // пиджак/кардиган — сбоку слева от базы (верх+низ или платье); без верха и платья (ручная сборка) — на месте верха
  const T = P.top || (P.dress ? null : P.shirt), side = P.shirt && P.shirt !== T ? P.shirt : null;
  if (P.dress) col.push(P.dress);
  else { if (T) col.push(T); if (P.bottom) col.push(P.bottom); }
  if (P.shoes) col.push(P.shoes);
  let y = 0; const pos = [];
  col.forEach((it, i) => {
    if (i > 0) {
      const prev = col[i - 1];
      if (it === P.shoes) y -= it.h * .35;           // обувь заходит под штанины/подол
      else if (prev === T) y -= prev.h * .14;        // верх заходит на пояс
    }
    pos.push({it, y}); y += it.h;
  });
  const totalH = Math.max(y, .01);
  const colW = Math.max(...col.map(it => it.w), .01);
  // пиджак/кардиган ставим так же, как верхнюю одежду: рядом, чуть заходя за базу. Если есть и то и другое —
  // верхняя слева, пиджак справа (сумка/аксессуар тогда ниже)
  const sideRight = side && P.outer ? side : null, sideLeft = P.outer || side;
  const sideL = sideLeft ? sideLeft.w * .7 : 0;
  const sideR = Math.max((P.bag || P.acc) ? Math.max(P.bag?.w || 0, P.acc?.w || 0) * .85 : 0, sideRight ? sideRight.w * .7 : 0);
  const s = Math.min(BH * .94 / totalH, BW * .98 / (colW + sideL + sideR));
  const cx = BW / 2 + (sideL - sideR) * s / 2;
  const y0 = (BH - totalH * s) / 2;
  const place = (it, x, yy, z) => {
    Object.assign(it.el.style, {left: x + 'px', top: yy + 'px', width: it.w * s + 'px', height: it.h * s + 'px', zIndex: z});
    it.el.classList.add('ready');
  };
  const z = {outer: 1, bottom: 2, dress: 2, shoes: 3, top: 4, shirt: 4, bag: 6, acc: 7};
  for (const {it, y: yy} of pos) place(it, cx - it.w * s / 2, y0 + yy * s, z[it.el.dataset.cat]);
  const colLeft = cx - colW * s / 2, colRight = cx + colW * s / 2;
  const topY = y0;
  const hipY = y0 + (P.bottom ? pos.find(p => p.it === P.bottom).y : (P.dress ? P.dress.h * .4 : totalH * .4)) * s;
  if (sideLeft) place(sideLeft, Math.max(0, colLeft - sideLeft.w * s * .7), topY, 1);          // сзади, слева
  if (sideRight) place(sideRight, Math.min(BW - sideRight.w * s, colRight - sideRight.w * s * .3), topY, 1); // сзади, справа
  if (P.bag) place(P.bag, Math.min(BW - P.bag.w * s, colRight - P.bag.w * s * .15), hipY - P.bag.h * s * .1, z.bag); // сумка у бедра
  if (P.acc) place(P.acc, Math.min(BW - P.acc.w * s, colRight - P.acc.w * s * .2), sideRight ? y0 + totalH * s - P.acc.h * s * 1.6 : topY, z.acc);
}
window.addEventListener('resize', () => layoutBoard());

/* ---- Примерка на себе (Gemini) ---- */
let tryBlob = null, tryUrl = null;
async function tryOn() {
  if (!S.current) return;
  if (!IMG.enabled) { toast('Нужен ключ Gemini: ⋯ → «Улучшение фото»'); return; }
  const selfie = await DB.get('kv', 'selfie');
  if (!selfie) { toast('Сначала загрузи своё фото: ⋯ → «📸 Моё фото для примерки»'); $('#btnMenu').click(); return; }
  const dlg = $('#dlgTry'); if (!dlg.open) dlg.showModal();
  $('#tryStatus').textContent = '👗 Одеваю… (~20–40 сек)'; $('#tryStatus').classList.remove('hidden');
  $('#tryAgain').disabled = $('#trySave').disabled = true;
  try {
    const items = [];
    for (const id of S.current) { const it = itemById(id), ph = await DB.get('photos', id); if (it && ph) items.push({cat: it.cat, blob: ph.full}); }
    tryBlob = await IMG.tryOn(selfie, items);
    if (tryUrl) URL.revokeObjectURL(tryUrl);
    tryUrl = URL.createObjectURL(tryBlob); $('#tryImg').src = tryUrl;
  } catch (e) { console.error(e); toast('Примерка не удалась: ' + e.message); }
  finally { $('#tryStatus').classList.add('hidden'); $('#tryAgain').disabled = false; $('#trySave').disabled = !tryBlob; }
}
async function saveTry() {
  if (!tryBlob) return;
  const file = new File([tryBlob], `primerka-${today()}.jpg`, {type: tryBlob.type || 'image/jpeg'});
  if (navigator.canShare && navigator.canShare({files: [file]})) { try { await navigator.share({files: [file]}); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = tryUrl; a.download = file.name; a.click();
}
async function setSelfie(file) {
  const img = await loadImage(file);
  const blob = await resize(img, 1280, .85);
  await DB.put('kv', blob, 'selfie'); await DB.put('kv', blob, 'selfie_orig');
  showSelfie(blob); toast('Фото сохранено 📸 Нажми «✨ Привести в порядок», чтобы AI его подготовил');
}
// AI: аккуратная причёска, ровная поза и пропорции, базовая одежда — на этом фото потом все примерки
async function prepSelfie() {
  if (!IMG.enabled) { toast('Нужен ключ Gemini (поле выше)'); return; }
  const orig = await DB.get('kv', 'selfie_orig') || await DB.get('kv', 'selfie');
  if (!orig) { toast('Сначала загрузи фото: «📸 Моё фото для примерки»'); return; }
  const b = $('#btnSelfiePrep'); b.disabled = true; b.textContent = '✨ Готовлю… (~20 сек)';
  try {
    const out = await IMG.prepSelfie(orig);
    await DB.put('kv', out, 'selfie'); showSelfie(out);
    toast('Готово ✨ Теперь примерки будут на этом фото');
    $('#tryImg').src = URL.createObjectURL(out); $('#tryStatus').classList.add('hidden');
    tryBlob = out; tryUrl = $('#tryImg').src; $('#trySave').disabled = false; $('#tryAgain').disabled = true;
    $('#dlgTry').showModal();
  } catch (e) { console.error(e); toast('Не вышло: ' + e.message); }
  finally { b.disabled = false; b.textContent = '✨ Привести в порядок (AI)'; }
}
async function selfieOrig() {
  const orig = await DB.get('kv', 'selfie_orig'); if (!orig) return;
  await DB.put('kv', orig, 'selfie'); showSelfie(orig); toast('Вернула оригинальное фото');
}
function showSelfie(blob) {
  const p = $('#selfiePrev'); if (!blob) { p.classList.add('hidden'); return; }
  if (p.src.startsWith('blob:')) URL.revokeObjectURL(p.src);
  p.src = URL.createObjectURL(blob); p.classList.remove('hidden');
}

async function wear(ids) {
  const o = {id: uid(), date: today(), ts: Date.now(), items: ids.slice()};
  await DB.put('outfits', o); S.outfits.unshift(o);
  const now = new Date().toISOString();
  for (const id of ids) {
    const it = itemById(id); if (!it) continue;
    it.lastWorn = now; it.worn = (it.worn || 0) + 1; await DB.put('items', it);
  }
  S.locked.clear();
  toast('Отличный выбор! Записала в историю 💛');
}
async function dislikeCurrent() {
  if (!S.current) return;
  const ids = S.current, main = ['top','shirt','bottom','dress','outer'];
  for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
    const A = itemById(ids[a]), B = itemById(ids[b]);
    if (main.includes(A.cat) || main.includes(B.cat)) S.dislikes.add(pairKey(ids[a], ids[b]));
  }
  await DB.put('kv', [...S.dislikes], 'dislikes');
  toast('Поняла, такое больше не предлагаю');
  suggest();
}

/* ============ AI-СТИЛИСТ (чат) ============ */
function aiContext() {
  return {
    weather: S.weather, season: SEASONS.find(s => s.id === currentSeason()).name,
    wardrobe: S.items.map(i => ({id: i.id, type: CAT[i.cat].name, color: COLOR[i.color]?.name,
      seasons: i.seasons.map(s => SEASONS.find(x => x.id === s).name),
      occasions: i.occ.map(o => OCC[o]?.name).filter(Boolean), note: i.note || undefined,
      worn_days_ago: i.lastWorn ? Math.round(daysAgo(i.lastWorn)) : null})),
    history: S.outfits.slice(0, 7).map(o => ({date: o.date, items: o.items})),
  };
}
function renderChat() {
  const on = AI.enabled;
  $('#chatOff').classList.toggle('hidden', on);
  $('#chatOn').classList.toggle('hidden', !on);
  if (!on) return;
  const log = S.chat.length ? S.chat : [{role: 'assistant', content: 'Привет! Я твой стилист 💛 Расскажи, куда собираешься — подберу образ из твоих вещей.', outfit_ids: []}];
  $('#chatLog').innerHTML = log.map((m, i) => {
    if (m.role === 'user') return `<div class="msg-b user">${esc(m.content)}</div>`;
    if (m.role === 'error') return `<div class="msg-b err">${esc(m.content)}</div>`;
    const look = (m.outfit_ids || []).filter(id => S.thumbs.has(id));
    return `<div class="msg-b bot">${esc(m.content)}${look.length ? `
      <div class="look">${look.map(id => `<img src="${thumbUrl(id)}" alt="">`).join('')}</div>
      <div class="look-act"><button class="btn" data-show="${i}">Открыть</button><button class="btn accent" data-wear="${i}">Надеваю ✓</button></div>` : ''}</div>`;
  }).join('') + (chatBusy ? '<div class="msg-b bot typing">печатает…</div>' : '');
  $('#chatQuick').innerHTML = S.chat.length ? '' : ['Что надеть сегодня?', 'Корпоратив вечером', 'Офис, важная встреча', 'Прогулка в парке', 'Чего мне не хватает в гардеробе?']
    .map(q => `<button class="chip" data-q="${esc(q)}">${q}</button>`).join('');
  $('#chatSend').disabled = chatBusy;
  window.scrollTo(0, document.body.scrollHeight);
}
let chatBusy = false;
/* ---- Голосовое в чат: запись -> расшифровка (Gemini) -> текст в поле ввода ---- */
let rec = null;
async function toggleVoice() {
  if (rec) { rec.stop(); return; }
  if (!IMG.enabled) {
    // без ключа Gemini пробуем встроенное распознавание браузера
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast('Нужен ключ Gemini в ⋯ (или микрофон на клавиатуре)'); return; }
    const sr = new SR(); sr.lang = 'ru-RU'; sr.interimResults = true;
    const base = $('#chatInput').value ? $('#chatInput').value + ' ' : '';
    rec = sr; $('#chatMic').classList.add('rec'); $('#chatMic').textContent = '⏹';
    sr.onresult = e => { $('#chatInput').value = base + [...e.results].map(r => r[0].transcript).join(''); };
    sr.onend = sr.onerror = () => { rec = null; $('#chatMic').classList.remove('rec'); $('#chatMic').textContent = '🎤'; };
    sr.start(); return;
  }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); }
  catch { toast('Нет доступа к микрофону — разреши в настройках'); return; }
  const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => window.MediaRecorder?.isTypeSupported?.(t)) || '';
  const mr = new MediaRecorder(stream, type ? {mimeType: type} : undefined), chunks = [];
  rec = mr; const t0 = Date.now();
  const btn = $('#chatMic'); btn.classList.add('rec');
  const tick = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); btn.textContent = '⏹ ' + s; if (s >= 120) mr.stop(); }, 500);
  btn.textContent = '⏹ 0';
  mr.ondataavailable = e => e.data.size && chunks.push(e.data);
  mr.onstop = async () => {
    clearInterval(tick); stream.getTracks().forEach(t => t.stop()); rec = null;
    btn.classList.remove('rec'); btn.textContent = '…'; btn.disabled = true;
    const inp = $('#chatInput'), was = inp.placeholder; inp.placeholder = 'Расшифровываю голосовое…';
    try {
      if (Date.now() - t0 < 700) throw new Error('Слишком коротко — нажми 🎤, говори, потом нажми ⏹');
      const text = await IMG.transcribe(new Blob(chunks, {type: mr.mimeType || type || 'audio/mp4'}));
      if (!text) throw new Error('Не расслышал, попробуй ещё раз');
      inp.value = (inp.value ? inp.value + ' ' : '') + text; inp.focus();
    } catch (e) { toast(e.message); }
    finally { inp.placeholder = was; btn.textContent = '🎤'; btn.disabled = false; }
  };
  mr.start();
}
async function sendChat(text) {
  text = text.trim(); if (!text || chatBusy) return;
  S.chat.push({role: 'user', content: text});
  chatBusy = true; renderChat();
  try {
    const history = S.chat.filter(m => m.role !== 'error').map(m => ({role: m.role, content: m.content}));
    const r = await AI.chat(history, aiContext());
    S.chat.push({role: 'assistant', content: r.reply, outfit_ids: r.outfit_ids});
  } catch (e) {
    S.chat.push({role: 'error', content: 'Ошибка: ' + e.message});
  }
  if (S.chat.length > 60) S.chat = S.chat.slice(-60);
  DB.put('kv', S.chat, 'chat');
  chatBusy = false; renderChat();
}

/* ============ УЛУЧШИТЬ ВСЕ ФОТО РАЗОМ ============ */
let enhAllRunning = false;
async function enhanceAll() {
  if (!IMG.enabled) { toast('Сначала вставь ключ Gemini и нажми «Сохранить»'); return; }
  if (enhAllRunning) { toast('Уже улучшаю…'); return; }
  const todo = S.items.filter(i => i.photo !== 'ai');
  if (!todo.length) { toast('Все фото уже улучшены ✨'); return; }
  if (!confirm(`Улучшить ${todo.length} фото через AI? Это ≈$${(todo.length * 0.035).toFixed(2)} и ~${Math.ceil(todo.length * 20 / 60)} мин. Не закрывай приложение.`)) return;
  $('#dlgMenu').close(); enhAllRunning = true;
  let ok = 0, fail = 0;
  for (const it of todo) {
    toast(`✨ Улучшаю ${ok + fail + 1} из ${todo.length}…`);
    try {
      const ph = await DB.get('photos', it.id);
      const r = await trimWhite(await IMG.enhance(ph.full, it.cat));
      await DB.put('photos', {full: r.full, thumb: r.thumb}, it.id);
      it.photo = 'ai'; it.color = r.color; await DB.put('items', it);
      if (S.thumbs.has(it.id)) URL.revokeObjectURL(S.thumbs.get(it.id));
      S.thumbs.set(it.id, URL.createObjectURL(r.thumb));
      ok++; renderWardrobe(); if (S.current) renderOutfit();
    } catch (e) {
      console.error(e); fail++;
      if (/key|permission|quota|billing|location/i.test(e.message)) { toast('Стоп: ' + e.message); break; }
    }
  }
  enhAllRunning = false;
  toast(`Готово: улучшено ${ok}${fail ? `, не вышло ${fail}` : ''}`);
}

/* ============ ИСТОРИЯ ============ */
/* ---- Сохранённые луки (избранное) ---- */
const lookKey = ids => ids.slice().sort().join('|');
const savedIdx = ids => ids?.length ? S.saved.findIndex(l => lookKey(l.ids) === lookKey(ids)) : -1;
function updateSaveBtn() {
  const on = savedIdx(S.current) >= 0;
  $('#btnSave').classList.toggle('on', on);
  $('#btnSave').textContent = on ? '★ Сохранён' : '⭐ Сохранить';
}
async function toggleSave() {
  if (!S.current?.length) return;
  const i = savedIdx(S.current);
  if (i >= 0) { S.saved.splice(i, 1); toast('Убрано из сохранённых'); }
  else { S.saved.unshift({id: uid(), ids: S.current.slice(), occ: S.occ, ts: Date.now()}); toast('Лук сохранён ⭐ — он во вкладке «Луки»'); }
  await DB.put('kv', S.saved, 'saved'); updateSaveBtn();
}
let histTab = null;
function renderHistory() {
  const tab = histTab || (S.saved.length || !S.outfits.length ? 'saved' : 'worn');
  $('#histTabs').innerHTML = `<button class="chip ${tab === 'saved' ? 'on' : ''}" data-ht="saved">⭐ Сохранённые ${S.saved.length}</button>
    <button class="chip ${tab === 'worn' ? 'on' : ''}" data-ht="worn">📅 Носила ${S.outfits.length}</button>`;
  if (tab === 'saved') {
    if (!S.saved.length) { $('#history').innerHTML = '<div class="empty">Собери или подбери лук и нажми «⭐ Сохранить» — он появится здесь.</div>'; return; }
    $('#history').innerHTML = S.saved.map(l => `<div class="day saved" data-sid="${l.id}"><div class="d"><span>${OCC[l.occ]?.name || ''} · ${new Date(l.ts).toLocaleDateString('ru-RU', {day:'numeric', month:'long'})}</span>
      <button class="del" data-del="${l.id}" aria-label="Удалить">✕</button></div><div class="row">
      ${l.ids.filter(id => S.thumbs.has(id)).map(id => `<img src="${thumbUrl(id)}" alt="">`).join('')}</div></div>`).join('');
    return;
  }
  if (!S.outfits.length) { $('#history').innerHTML = '<div class="empty">Здесь появятся луки, которые ты отметишь «Надеваю ✓».</div>'; return; }
  const fmt = d => new Date(d + 'T12:00').toLocaleDateString('ru-RU', {weekday:'short', day:'numeric', month:'long'});
  $('#history').innerHTML = S.outfits.map(o => `<div class="day"><div class="d">${fmt(o.date)}</div><div class="row">
    ${o.items.filter(id => S.thumbs.has(id)).map(id => `<img src="${thumbUrl(id)}" alt="">`).join('')}</div></div>`).join('');
}

/* ============ РЕЗЕРВНАЯ КОПИЯ ============ */
const blob2data = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
async function exportBackup() {
  toast('Готовлю копию…');
  const photos = {};
  for (const it of S.items) { const p = await DB.get('photos', it.id); if (p?.full) photos[it.id] = await blob2data(p.full); }
  const data = {app: 'wardrobe', v: 1, at: new Date().toISOString(), items: S.items, outfits: S.outfits, saved: S.saved,
                dislikes: [...S.dislikes], photos};
  const name = `garderob-${today()}.json`;
  const file = new File([JSON.stringify(data)], name, {type: 'application/json'});
  if (navigator.canShare && navigator.canShare({files: [file]})) {
    try { await navigator.share({files: [file], title: 'Гардероб — резервная копия'}); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function importBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { toast('Это не файл копии'); return; }
  if (data.app !== 'wardrobe') { toast('Это не файл копии гардероба'); return; }
  if (!confirm(`В копии ${data.items.length} вещей. Заменить текущий гардероб?`)) return;
  toast('Восстанавливаю…');
  await DB.clear('items'); await DB.clear('photos'); await DB.clear('outfits');
  S.thumbs.forEach(u => URL.revokeObjectURL(u)); S.thumbs.clear();
  for (const it of data.items) {
    const src = data.photos[it.id]; if (!src) continue;
    const full = await (await fetch(src)).blob();
    const thumb = await resize(await loadImage(full), 480, .78);
    await DB.put('items', it); await DB.put('photos', {full, thumb}, it.id);
  }
  for (const o of data.outfits || []) await DB.put('outfits', o);
  await DB.put('kv', data.dislikes || [], 'dislikes');
  await DB.put('kv', data.saved || [], 'saved');
  await loadAll(); S.current = null; S.locked.clear();
  renderWardrobe(); $('#dlgMenu').close(); toast('Готово ✓');
}

/* ============ СОБЫТИЯ ============ */
function bind() {
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => showView(b.dataset.view));
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d && d.id !== 'dlgItem') d.close(); }));
  $('#dlgItem').addEventListener('cancel', e => e.preventDefault()); // не закрывать «назад» посреди очереди

  $('#fab').onclick = () => $('#dlgAdd').showModal();
  $('#addCamera').onclick = () => { $('#dlgAdd').close(); $('#fileCamera').click(); };
  $('#addGallery').onclick = () => { $('#dlgAdd').close(); $('#fileGallery').click(); };
  for (const id of ['#fileCamera', '#fileGallery']) $(id).onchange = e => { if (e.target.files.length) startQueue(e.target.files); e.target.value = ''; };

  $('#catFilter').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { S.filter = b.dataset.f; renderWardrobe(); } };
  $('#grid').onclick = e => { const b = e.target.closest('[data-id]'); if (b) editExisting(b.dataset.id); };

  const onChip = (sel, fn) => $(sel).onclick = e => { const b = e.target.closest('[data-v]'); if (b && editing) { fn(b.dataset.v); renderItemForm(); } };
  const toggle = (arr, v) => arr.includes(v) ? arr.splice(arr.indexOf(v), 1) : arr.push(v);
  onChip('#itemCat', v => { editing.item.cat = v; if (editing.autoPending) scheduleAutoEnhance(); });
  onChip('#itemColor', v => editing.item.color = v);
  onChip('#itemSeason', v => toggle(editing.item.seasons, v));
  onChip('#itemOcc', v => toggle(editing.item.occ, v));
  $('#btnCut').onclick = cutCurrent;
  $('#btnEnh').onclick = enhanceCurrent;
  $('#btnOrig').onclick = restoreOrig;
  // зажать фото — показать оригинал (сравнение «было / стало»)
  let origUrl = null;
  const showOrig = e => { if (!editing?.cut) return; e.preventDefault(); origUrl = URL.createObjectURL(editing.orig.full); $('#itemPhoto').src = origUrl; };
  const hideOrig = () => { if (!origUrl) return; $('#itemPhoto').src = editing?.previewUrl || ''; URL.revokeObjectURL(origUrl); origUrl = null; };
  $('#itemPhoto').addEventListener('pointerdown', showOrig);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => $('#itemPhoto').addEventListener(t, hideOrig));
  $('#itemPhoto').addEventListener('contextmenu', e => e.preventDefault());
  $('#itemSave').onclick = saveItem;
  // Лук под эту вещь: сохраняем карточку, закрепляем вещь 📌 и подбираем остальное
  $('#itemLook').onclick = async () => {
    if (!editing) return;
    const id = editing.item.id; await saveItem();
    if (S.build) setBuild(false);
    S.locked.clear(); S.locked.add(id); S.current = null;
    showView('outfit');
  };
  $('#itemDelete').onclick = deleteItem;
  // «Назад» и смахивание вниз — как на iPhone: изменения сохраняются, возврат к списку
  $('#itemBack').onclick = () => editing && saveItem();
  (() => {
    const dlg = $('#dlgItem'); let y0 = null, x0 = 0, dy = 0;
    dlg.addEventListener('touchstart', e => {
      // тянуть можно за верхнюю полоску всегда, за остальное — только когда карточка прокручена в самый верх
      if (e.touches.length !== 1 || (dlg.scrollTop > 0 && !e.target.closest('#itemTop'))) { y0 = null; return; }
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; dlg.classList.remove('snap');
    }, {passive: true});
    dlg.addEventListener('touchmove', e => {
      if (y0 === null) return;
      dy = e.touches[0].clientY - y0;
      if (dy < 0 || (dy < 12 && Math.abs(e.touches[0].clientX - x0) > dy)) { if (dy < 0 || Math.abs(e.touches[0].clientX - x0) > 12) { y0 = null; dlg.style.transform = ''; } return; } // вверх или вбок — это прокрутка
      if (dy > 0) { dlg.style.transform = `translateY(${dy}px)`; if (e.cancelable) e.preventDefault(); }
    }, {passive: false});
    dlg.addEventListener('touchend', () => {
      if (y0 === null) return; y0 = null;
      dlg.classList.add('snap'); dlg.style.transform = '';
      if (dy > 110 && editing) saveItem();
    });
  })();
  $('#itemCancel').onclick = () => { const wasNew = editing?.isNew; closeItem(); if (wasNew) nextInQueue(); };

  $('#occFilter').onclick = e => { const b = e.target.closest('[data-o]'); if (b) { S.occ = b.dataset.o; renderWeather(); suggest(); } };
  $('#weather').onclick = () => {
    const seq = [null, 'summer', 'demi', 'winter'];
    S.seasonOverride = seq[(seq.indexOf(S.seasonOverride) + 1) % seq.length];
    renderWeather(); suggest();
  };
  $('#outfit').onclick = e => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    if (S.build) { togglePick(b.dataset.id); return; }
    const id = b.dataset.id, cat = itemById(id).cat;
    if (S.locked.has(id)) S.locked.delete(id);
    else {
      for (const l of [...S.locked]) {
        const lc = itemById(l)?.cat;
        if (lc === cat || (cat === 'dress' && ['top','bottom'].includes(lc)) || (lc === 'dress' && ['top','bottom'].includes(cat))) S.locked.delete(l);
      }
      S.locked.add(id);
    }
    renderOutfit();
  };
  $('#btnBuild').onclick = () => setBuild(!S.build);
  $('#pickCats').onclick = e => { const b = e.target.closest('[data-pc]'); if (b) { pickCat = b.dataset.pc; renderPicker(); } };
  $('#pickGrid').onclick = e => { const b = e.target.closest('[data-id]'); if (b) togglePick(b.dataset.id); };
  $('#btnBack').onclick = () => navStep(-1);
  $('#btnFwd').onclick = () => navStep(1);
  $('#btnTryOn').onclick = tryOn;
  $('#tryAgain').onclick = tryOn;
  $('#trySave').onclick = saveTry;
  $('#btnSelfie').onclick = () => $('#fileSelfie').click();
  $('#btnSelfiePrep').onclick = prepSelfie;
  $('#btnSelfieOrig').onclick = selfieOrig;
  $('#fileSelfie').onchange = e => { if (e.target.files[0]) setSelfie(e.target.files[0]); e.target.value = ''; };
  $('#btnNext').onclick = suggest;
  $('#btnRandom').onclick = randomize;
  $('#btnWear').onclick = () => S.current && wear(S.current);
  $('#btnSave').onclick = toggleSave;
  $('#histTabs').onclick = e => { const b = e.target.closest('[data-ht]'); if (b) { histTab = b.dataset.ht; renderHistory(); } };
  $('#history').onclick = async e => {
    const del = e.target.closest('[data-del]');
    if (del) {
      if (!confirm('Убрать этот лук из сохранённых?')) return;
      S.saved = S.saved.filter(l => l.id !== del.dataset.del); await DB.put('kv', S.saved, 'saved'); renderHistory(); return;
    }
    const card = e.target.closest('[data-sid]'); if (!card) return;
    const l = S.saved.find(x => x.id === card.dataset.sid); if (!l) return;
    if (S.build) setBuild(false);
    S.current = l.ids.filter(itemById); S.occ = l.occ || S.occ; S.locked.clear();
    navPushLook(S.current); showView('outfit'); renderWeather();
  };
  $('#btnDislike').onclick = dislikeCurrent;

  // чат
  $('#chatMic').onclick = toggleVoice;
  $('#chatForm').onsubmit = e => { e.preventDefault(); const v = $('#chatInput').value; $('#chatInput').value = ''; sendChat(v); };
  $('#chatQuick').onclick = e => { const b = e.target.closest('[data-q]'); if (b) sendChat(b.dataset.q); };
  $('#chatLog').onclick = e => {
    const s = e.target.closest('[data-show]'), w = e.target.closest('[data-wear]');
    const m = S.chat[(s || w)?.dataset.show ?? (s || w)?.dataset.wear];
    if (!m) return;
    if (w) wear(m.outfit_ids);
    if (s) { S.current = m.outfit_ids.slice(); S.locked.clear(); navPushLook(S.current); showView('outfit'); }
  };

  // меню / настройки
  $('#btnMenu').onclick = async () => {
    let usage = '';
    if (navigator.storage?.estimate) { const e = await navigator.storage.estimate(); usage = ` · занято ${(e.usage / 1048576).toFixed(0)} МБ`; }
    $('#stats').textContent = `Версия ${APP_VERSION} · вещей: ${S.items.length} · луков в истории: ${S.outfits.length}${usage}`;
    $('#optCut').checked = autoCut();
    const c = AI.cfg; $('#aiProvider').value = c.provider || ''; $('#aiKey').value = c.key || ''; $('#aiModel').value = c.model || '';
    $('#aiModel').placeholder = `Модель (по умолчанию ${AI.defaults[c.provider || 'anthropic']})`;
    const ic = IMG.cfg;
    $('#imgModel').innerHTML = IMG.models.map(m => `<option value="${m.id}">${m.name}</option>`).join('');
    DB.get('kv', 'selfie').then(showSelfie);
    $('#imgKey').value = ic.key || ''; $('#imgModel').value = ic.model || IMG.models[0].id; $('#imgAuto').checked = !!ic.auto;
    $('#dlgMenu').showModal();
  };
  $('#optCut').onchange = e => localStorage.setItem('autoCut', e.target.checked ? '1' : '0');
  $('#aiProvider').onchange = e => $('#aiModel').placeholder = `Модель (по умолчанию ${AI.defaults[e.target.value || 'anthropic']})`;
  $('#aiSave').onclick = () => {
    AI.cfg = {provider: $('#aiProvider').value, key: $('#aiKey').value.trim(), model: $('#aiModel').value.trim()};
    toast(AI.enabled ? 'AI-стилист включён 💬' : 'AI-стилист выключен');
    $('#dlgMenu').close();
  };
  const saveImgCfg = () => { IMG.cfg = {key: $('#imgKey').value.trim(), model: $('#imgModel').value, auto: $('#imgAuto').checked}; };
  for (const id of ['#imgKey', '#imgModel', '#imgAuto']) $(id).addEventListener('change', saveImgCfg);
  $('#imgKey').addEventListener('input', saveImgCfg);
  // принудительное обновление: сносим офлайн-кэш приложения (вещи и фото НЕ трогаем)
  $('#btnUpdate').onclick = async () => {
    toast('Обновляю…');
    try {
      for (const r of await navigator.serviceWorker?.getRegistrations?.() || []) await r.unregister();
      for (const k of await caches.keys()) if (k.startsWith('shell-')) await caches.delete(k);
    } catch {}
    location.replace(location.pathname + '?u=' + Date.now());
  };
  $('#imgSave').onclick = () => {
    IMG.cfg = {key: $('#imgKey').value.trim(), model: $('#imgModel').value, auto: $('#imgAuto').checked};
    toast(IMG.enabled ? 'AI-улучшение фото включено ✨' : 'AI-улучшение фото выключено');
    $('#dlgMenu').close();
  };
  $('#btnEnhAll').onclick = enhanceAll;
  $('#btnExport').onclick = exportBackup;
  $('#btnImport').onclick = () => $('#fileImport').click();
  $('#fileImport').onchange = e => { if (e.target.files[0]) importBackup(e.target.files[0]); e.target.value = ''; };
}

/* ============ СТАРТ ============ */
(async () => {
  await DB.open();
  if (navigator.storage?.persist) navigator.storage.persist(); // просим браузер не чистить данные
  await loadAll();
  bind(); renderWardrobe(); updateNavBtns();
  // Быстрая настройка ключом из ссылки: …/garderob/#ds=КЛЮЧ — ключ сохраняется на телефоне, из адреса убирается.
  // (часть после # не уходит на сервер)
  const hashKey = () => {
    const hk = new URLSearchParams(location.hash.slice(1));
    if (!hk.get('ds')) return;
    AI.cfg = {provider: 'deepseek', key: hk.get('ds').trim(), model: ''};
    history.replaceState(null, '', location.pathname + location.search);
    toast('Стилист DeepSeek подключён ✓');
  };
  hashKey(); window.addEventListener('hashchange', hashKey);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const hadSW = !!navigator.serviceWorker.controller;
    const reg = await navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'});
    // при каждом открытии приложения проверяем обновление; новая версия -> перезагрузка
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update(); });
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadSW || reloaded || editing) return;
      reloaded = true; location.reload();
    });
  }
})();
