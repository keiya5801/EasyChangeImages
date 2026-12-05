(() => {
  'use strict';

  // ---------- Fonts ----------
  const GOOGLE_FONTS = [
    { name: 'Noto Sans JP', q: 'Noto+Sans+JP:wght@400;700', label: 'Noto Sans JP（ゴシック）' },
    { name: 'Noto Serif JP', q: 'Noto+Serif+JP:wght@400;700', label: 'Noto Serif JP（明朝）' },
    { name: 'M PLUS Rounded 1c', q: 'M+PLUS+Rounded+1c:wght@400;700', label: 'M PLUS Rounded 1c（丸ゴシック）' },
    { name: 'Zen Maru Gothic', q: 'Zen+Maru+Gothic:wght@400;700', label: 'Zen Maru Gothic（丸ゴシック）' },
    { name: 'Zen Kaku Gothic New', q: 'Zen+Kaku+Gothic+New:wght@400;700', label: 'Zen Kaku Gothic New' },
    { name: 'Shippori Mincho', q: 'Shippori+Mincho:wght@400;700', label: 'しっぽり明朝' },
    { name: 'Sawarabi Mincho', q: 'Sawarabi+Mincho', label: 'さわらび明朝' },
    { name: 'Kosugi Maru', q: 'Kosugi+Maru', label: '小杉丸ゴシック' },
    { name: 'Dela Gothic One', q: 'Dela+Gothic+One', label: 'Dela Gothic One（極太）' },
    { name: 'RocknRoll One', q: 'RocknRoll+One', label: 'ロックンロール One' },
    { name: 'Reggae One', q: 'Reggae+One', label: 'レゲエ One' },
    { name: 'Yusei Magic', q: 'Yusei+Magic', label: 'Yusei Magic（マジック）' },
    { name: 'Hachi Maru Pop', q: 'Hachi+Maru+Pop', label: 'はちまるポップ' },
    { name: 'Klee One', q: 'Klee+One', label: 'クレー（手書き風）' },
    { name: 'Kaisei Decol', q: 'Kaisei+Decol', label: '解星デコール' },
    { name: 'DotGothic16', q: 'DotGothic16', label: 'DotGothic16（ドット）' },
    { name: 'Roboto', q: 'Roboto:wght@400;700', label: 'Roboto' },
    { name: 'Montserrat', q: 'Montserrat:wght@400;700', label: 'Montserrat' },
    { name: 'Oswald', q: 'Oswald:wght@400;700', label: 'Oswald' },
    { name: 'Playfair Display', q: 'Playfair+Display:wght@400;700', label: 'Playfair Display' },
    { name: 'Bebas Neue', q: 'Bebas+Neue', label: 'Bebas Neue' },
    { name: 'Pacifico', q: 'Pacifico', label: 'Pacifico' },
  ];
  const SYSTEM_FONTS = [
    { name: 'sans-serif', label: 'システム ゴシック' },
    { name: 'serif', label: 'システム 明朝' },
  ];
  const DEFAULT_FONT = 'Noto Sans JP';

  for (const f of GOOGLE_FONTS) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${f.q}&display=swap`;
    document.head.appendChild(link);
  }
  const cssFamily = (name) =>
    name === 'sans-serif' || name === 'serif' ? name : `"${name}", sans-serif`;

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const viewport = $('viewport'), stageWrap = $('stageWrap'), stage = $('stage');
  const baseCanvas = $('baseCanvas'), baseCtx = baseCanvas.getContext('2d', { willReadFrequently: true });
  const layersEl = $('layers'), selRect = $('selRect');
  const fileInput = $('fileInput');
  const btn = {
    ocr: $('ocrBtn'), ocrRect: $('ocrRectBtn'), add: $('addTextBtn'), erase: $('eraseBtn'), undo: $('undoBtn'),
    compare: $('compareBtn'), fit: $('fitBtn'), export: $('exportBtn'),
  };
  const zoomRange = $('zoomRange'), zoomLabel = $('zoomLabel');
  const P = {
    text: $('pText'), font: $('pFont'), size: $('pSize'), sizeNum: $('pSizeNum'), color: $('pColor'),
    bold: $('pBold'), italic: $('pItalic'), strokeColor: $('pStrokeColor'), stroke: $('pStroke'),
    strokeVal: $('pStrokeVal'), spacing: $('pSpacing'), spacingVal: $('pSpacingVal'),
    lineHeight: $('pLineHeight'), lineHeightVal: $('pLineHeightVal'), rotate: $('pRotate'),
    rotateVal: $('pRotateVal'), align: $('pAlign'), vertical: $('pVertical'), x: $('pX'), y: $('pY'),
  };

  function fillFontSelect() {
    P.font.innerHTML = '';
    const groups = [
      ['日本語 / 欧文フォント', GOOGLE_FONTS],
      ['システム', SYSTEM_FONTS],
      ['追加したフォント', customFonts],
    ];
    for (const [label, list] of groups) {
      if (!list.length) continue;
      const g = document.createElement('optgroup');
      g.label = label;
      for (const f of list) {
        const o = document.createElement('option');
        o.value = f.name;
        o.textContent = f.label || f.name;
        o.style.fontFamily = cssFamily(f.name);
        g.appendChild(o);
      }
      P.font.appendChild(g);
    }
  }
  const customFonts = [];
  fillFontSelect();

  // ---------- State ----------
  let W = 0, H = 0, scale = 1;
  let layers = [];
  let selectedId = null;
  let nextId = 1;
  let mode = null; // null | 'erase' | 'ocr'
  let originalCanvas = null;
  const undoStack = [];

  const getLayer = (id) => layers.find((l) => l.id === id);
  const selected = () => getLayer(selectedId);

  // ---------- Image loading ----------
  async function loadImageFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      W = img.naturalWidth; H = img.naturalHeight;
      baseCanvas.width = W; baseCanvas.height = H;
      baseCtx.drawImage(img, 0, 0);
      originalCanvas = document.createElement('canvas');
      originalCanvas.width = W; originalCanvas.height = H;
      originalCanvas.getContext('2d').drawImage(img, 0, 0);
      originalCanvas.className = 'orig';
      originalCanvas.style.cssText = 'position:absolute;left:0;top:0;display:none;';
      stage.querySelector('canvas.orig')?.remove();
      stage.insertBefore(originalCanvas, layersEl);
    } catch (e) {
      alert('画像を読み込めませんでした: ' + e.message);
      return;
    } finally {
      URL.revokeObjectURL(url);
    }
    layers = []; selectedId = null; undoStack.length = 0;
    stage.style.width = W + 'px'; stage.style.height = H + 'px';
    $('empty').hidden = true;
    stageWrap.hidden = false;
    Object.values(btn).forEach((b) => (b.disabled = false));
    zoomRange.disabled = false;
    setMode(null);
    renderAll();
    fitZoom();
    updateUndoBtn();
  }

  fileInput.addEventListener('change', () => { loadImageFile(fileInput.files[0]); fileInput.value = ''; });
  viewport.addEventListener('dragover', (e) => { e.preventDefault(); viewport.classList.add('dragover'); });
  viewport.addEventListener('dragleave', () => viewport.classList.remove('dragover'));
  viewport.addEventListener('drop', (e) => {
    e.preventDefault(); viewport.classList.remove('dragover');
    const f = [...e.dataTransfer.files].find((f) => f.type.startsWith('image/'));
    if (f) loadImageFile(f);
  });
  window.addEventListener('paste', (e) => {
    const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
    if (item) { e.preventDefault(); loadImageFile(item.getAsFile()); }
  });

  // ---------- Zoom ----------
  function setZoom(s) {
    scale = Math.max(0.05, Math.min(5, s));
    stage.style.transform = `scale(${scale})`;
    stageWrap.style.width = W * scale + 'px';
    stageWrap.style.height = H * scale + 'px';
    zoomRange.value = Math.round(scale * 100);
    zoomLabel.textContent = Math.round(scale * 100) + '%';
    if (W) renderLayers();
  }
  function fitZoom() {
    const vw = viewport.clientWidth - 48, vh = viewport.clientHeight - 48;
    setZoom(Math.min(vw / W, vh / H, 1));
  }
  zoomRange.addEventListener('input', () => setZoom(zoomRange.value / 100));
  btn.fit.addEventListener('click', fitZoom);
  viewport.addEventListener('wheel', (e) => {
    if (!W || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    setZoom(scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
  }, { passive: false });

  // ---------- Undo ----------
  function pushUndo(withImage = false) {
    undoStack.push({
      layers: JSON.parse(JSON.stringify(layers)),
      selectedId,
      image: withImage ? baseCtx.getImageData(0, 0, W, H) : null,
    });
    if (undoStack.length > 60) {
      // drop oldest entries but keep memory bounded
      undoStack.shift();
    }
    updateUndoBtn();
  }
  let editingTimer = null;
  function pushUndoCoalesced() {
    if (!editingTimer) pushUndo(false);
    clearTimeout(editingTimer);
    editingTimer = setTimeout(() => (editingTimer = null), 800);
  }
  function undo() {
    const s = undoStack.pop();
    if (!s) return;
    if (s.image) baseCtx.putImageData(s.image, 0, 0);
    layers = s.layers;
    selectedId = getLayer(s.selectedId) ? s.selectedId : null;
    renderAll();
    updateUndoBtn();
  }
  function updateUndoBtn() { btn.undo.disabled = !W || undoStack.length === 0; }
  btn.undo.addEventListener('click', undo);

  // ---------- Layers ----------
  function newLayer(props) {
    return Object.assign({
      id: nextId++, text: 'テキスト', x: 20, y: 20, size: 48, font: DEFAULT_FONT, color: '#000000',
      bold: false, italic: false, strokeColor: '#ffffff', stroke: 0, spacing: 0, lineHeight: 1.2,
      rotate: 0, align: 'left', vertical: false, visible: true,
    }, props);
  }

  function layerEl(id) { return layersEl.querySelector(`[data-id="${id}"]`); }

  // ---------- Vertical text layout (shared by screen and export, so both match exactly) ----------
  const fontStr = (L) => `${L.italic ? 'italic ' : ''}${L.bold ? 700 : 400} ${L.size}px ${cssFamily(L.font)}`;
  const measureCtx = document.createElement('canvas').getContext('2d');
  // Rotated 90° in vertical writing (brackets, long-vowel mark, dashes, arrows, ellipsis...)
  const V_ROTATE = new Set([...'ー－〜～…‥＝→←⇒⇔（）「」『』【】〔〕［］｛｝〈〉《》〖〗〘〙＜＞｜：；—―–＿≒≠']);
  // Moved to the upper-right of the cell (、。，．)
  const V_PUNCT = new Set([...'、。，．､｡']);
  const V_SMALL = new Set([...'ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶㇰㇱㇲㇳㇴㇵㇶㇷㇸㇹㇺㇻㇼㇽㇾㇿ']);
  const isAscii = (ch) => ch.charCodeAt(0) >= 0x20 && ch.charCodeAt(0) <= 0x7e;

  function tokenizeColumn(line) {
    const chars = Array.from(line);
    const out = [];
    for (let i = 0; i < chars.length;) {
      if (isAscii(chars[i])) {
        let j = i;
        while (j < chars.length && isAscii(chars[j])) j++;
        const run = chars.slice(i, j).join('');
        // 縦中横: up to 2 half-width digits / ! ? are set horizontally in one cell
        if (/^[0-9!?]{1,2}$/.test(run)) out.push({ kind: 'tcy', text: run });
        else if (run.trim() === '') out.push({ kind: 'space', text: run });
        else out.push({ kind: 'run', text: run });
        i = j;
      } else {
        out.push({ kind: 'up', text: chars[i] });
        i++;
      }
    }
    return out;
  }

  function layoutVertical(L) {
    const ctx = measureCtx;
    ctx.font = fontStr(L);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    const size = L.size, sp = L.spacing, colW = size * L.lineHeight;
    const cols = L.text.split('\n').map((line) => {
      const glyphs = [];
      let y = 0;
      for (const t of tokenizeColumn(line)) {
        const g = { text: t.text, rot: 0, dx: 0, dy: 0, sx: 1, kind: t.kind };
        let adv;
        if (t.kind === 'run') {
          adv = ctx.measureText(t.text).width + sp * (Array.from(t.text).length - 1);
          g.rot = 90;
          g.spacing = sp;
        } else if (t.kind === 'space') {
          adv = ctx.measureText(t.text).width;
          g.text = '';
        } else if (t.kind === 'tcy') {
          adv = size;
          const w = ctx.measureText(t.text).width;
          if (w > size * 0.95) g.sx = (size * 0.95) / w;
        } else {
          adv = size;
          const ch = t.text;
          if (V_ROTATE.has(ch)) g.rot = 90;
          else if (V_PUNCT.has(ch)) { g.dx = size * 0.6; g.dy = -size * 0.6; }
          else if (V_SMALL.has(ch)) { g.dx = size * 0.1; g.dy = -size * 0.1; }
        }
        g.cy = y + adv / 2;
        glyphs.push(g);
        y += adv + sp;
      }
      return { glyphs, len: Math.max(0, y - sp) };
    });
    const boxW = Math.max(1, cols.length) * colW;
    const boxH = Math.max(size, ...cols.map((c) => c.len));
    const out = [];
    cols.forEach((c, i) => {
      const cx = boxW - (i + 0.5) * colW;
      const off = L.align === 'center' ? (boxH - c.len) / 2 : L.align === 'right' ? boxH - c.len : 0;
      for (const g of c.glyphs) if (g.text) out.push({ ...g, cx, cy: g.cy + off });
    });
    return { glyphs: out, boxW, boxH };
  }

  let fontsVersion = 0;
  document.fonts.addEventListener('loadingdone', () => { fontsVersion++; if (W) renderLayers(); });

  function renderVerticalDOM(box, txt, L) {
    const key = JSON.stringify([L.text, L.size, L.font, L.bold, L.italic, L.spacing, L.lineHeight, L.align, fontsVersion]);
    if (txt.dataset.key === key) return;
    txt.dataset.key = key;
    const { glyphs, boxW, boxH } = layoutVertical(L);
    box.style.width = boxW + 'px';
    box.style.height = boxH + 'px';
    txt.textContent = '';
    for (const g of glyphs) {
      const sp = document.createElement('span');
      sp.className = 'vg';
      sp.textContent = g.text;
      sp.style.left = g.cx + g.dx + 'px';
      sp.style.top = g.cy + g.dy + 'px';
      sp.style.letterSpacing = (g.spacing || 0) + 'px';
      let tf = 'translate(-50%,-50%)';
      if (g.rot) tf += ` rotate(${g.rot}deg)`;
      if (g.sx !== 1) tf += ` scaleX(${g.sx})`;
      sp.style.transform = tf;
      txt.appendChild(sp);
    }
  }

  function applyLayerStyle(el, L) {
    el.style.left = L.x + 'px';
    el.style.top = L.y + 'px';
    el.style.transform = L.rotate ? `rotate(${L.rotate}deg)` : '';
    el.classList.toggle('selected', L.id === selectedId);
    el.classList.toggle('hidden-layer', !L.visible);
    const box = el.firstChild;
    const s = box.style;
    s.fontFamily = cssFamily(L.font);
    s.fontSize = L.size + 'px';
    s.color = L.color;
    s.fontWeight = L.bold ? '700' : '400';
    s.fontStyle = L.italic ? 'italic' : 'normal';
    s.lineHeight = String(L.lineHeight);
    s.letterSpacing = L.spacing + 'px';
    s.textAlign = L.align;
    s.webkitTextStroke = L.stroke > 0 ? `${L.stroke * 2}px ${L.strokeColor}` : '';
    const span = box.firstChild;
    el.classList.toggle('vertical', !!L.vertical);
    if (L.vertical) {
      renderVerticalDOM(box, span, L);
    } else {
      if (span.dataset.key) { span.dataset.key = ''; span.textContent = ''; s.width = ''; s.height = ''; }
      if (span.textContent !== L.text) span.textContent = L.text;
    }
    const handle = box.lastChild;
    handle.style.transform = `scale(${1 / scale})`;
  }

  function renderLayers() {
    const ids = new Set(layers.map((l) => l.id));
    [...layersEl.children].forEach((el) => { if (!ids.has(+el.dataset.id)) el.remove(); });
    layers.forEach((L) => {
      let el = layerEl(L.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'layer';
        el.dataset.id = L.id;
        const box = document.createElement('div');
        box.className = 'box';
        const span = document.createElement('span');
        const handle = document.createElement('div');
        handle.className = 'handle';
        box.append(span, handle);
        el.appendChild(box);
      }
      layersEl.appendChild(el); // keeps z-order
      applyLayerStyle(el, L);
    });
  }

  function renderLayerList() {
    const ul = $('layerList');
    ul.innerHTML = '';
    [...layers].reverse().forEach((L) => {
      const li = document.createElement('li');
      li.className = L.id === selectedId ? 'on' : '';
      const eye = document.createElement('button');
      eye.className = 'eye';
      eye.textContent = L.visible ? '👁' : '—';
      eye.title = '表示/非表示';
      eye.onclick = (e) => {
        e.stopPropagation(); pushUndo(); L.visible = !L.visible; renderAll();
      };
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = L.text.replace(/\n/g, ' ') || '(空)';
      name.style.fontFamily = cssFamily(L.font);
      li.append(eye, name);
      li.onclick = () => select(L.id);
      ul.appendChild(li);
    });
    if (!layers.length) ul.innerHTML = '<li class="muted" style="cursor:default">まだありません</li>';
  }

  function renderPanel() {
    const L = selected();
    $('props').hidden = !L;
    $('noSel').hidden = !!L;
    if (!L) return;
    if (document.activeElement !== P.text) P.text.value = L.text;
    if (![...P.font.options].some((o) => o.value === L.font)) {
      customFonts.push({ name: L.font }); fillFontSelect();
    }
    P.font.value = L.font;
    P.size.value = Math.min(400, L.size);
    if (document.activeElement !== P.sizeNum) P.sizeNum.value = Math.round(L.size * 10) / 10;
    P.color.value = L.color;
    P.bold.checked = L.bold;
    P.italic.checked = L.italic;
    P.strokeColor.value = L.strokeColor;
    P.stroke.value = L.stroke; P.strokeVal.textContent = L.stroke;
    P.spacing.value = L.spacing; P.spacingVal.textContent = L.spacing;
    P.lineHeight.value = L.lineHeight; P.lineHeightVal.textContent = L.lineHeight;
    P.rotate.value = L.rotate; P.rotateVal.textContent = L.rotate + '°';
    [...P.align.children].forEach((b) => {
      b.classList.toggle('on', b.dataset.v === L.align);
      b.textContent = (L.vertical ? { left: '上', center: '中', right: '下' } : { left: '左', center: '中', right: '右' })[b.dataset.v];
    });
    P.vertical.checked = L.vertical;
    if (document.activeElement !== P.x) P.x.value = Math.round(L.x);
    if (document.activeElement !== P.y) P.y.value = Math.round(L.y);
  }

  function renderAll() { renderLayers(); renderLayerList(); renderPanel(); }

  function select(id) {
    selectedId = id;
    renderAll();
  }

  function addLayer(props) {
    const L = newLayer(props);
    layers.push(L);
    return L;
  }

  btn.add.addEventListener('click', () => {
    pushUndo();
    const size = Math.max(16, Math.round(Math.min(W, H) * 0.08));
    const L = addLayer({ x: Math.round(W * 0.1), y: Math.round(H * 0.1), size });
    setMode(null);
    select(L.id);
    P.text.focus(); P.text.select();
  });

  function deleteSelected() {
    const L = selected();
    if (!L) return;
    pushUndo();
    layers = layers.filter((l) => l !== L);
    selectedId = null;
    renderAll();
  }
  $('delBtn').addEventListener('click', deleteSelected);
  $('dupBtn').addEventListener('click', () => {
    const L = selected();
    if (!L) return;
    pushUndo();
    const c = addLayer({ ...L, id: undefined, x: L.x + 20, y: L.y + 20 });
    c.id = nextId++;
    select(c.id);
  });

  // ---------- Property panel ----------
  function bindProp(input, key, parse = (v) => v, evt = 'input') {
    input.addEventListener(evt, () => {
      const L = selected();
      if (!L) return;
      pushUndoCoalesced();
      L[key] = parse(input.type === 'checkbox' ? input.checked : input.value);
      renderAll();
    });
  }
  bindProp(P.text, 'text');
  bindProp(P.font, 'font', String, 'change');
  bindProp(P.size, 'size', Number);
  bindProp(P.sizeNum, 'size', (v) => Math.max(1, Number(v) || 1));
  bindProp(P.color, 'color');
  bindProp(P.bold, 'bold', Boolean, 'change');
  bindProp(P.italic, 'italic', Boolean, 'change');
  bindProp(P.strokeColor, 'strokeColor');
  bindProp(P.stroke, 'stroke', Number);
  bindProp(P.spacing, 'spacing', Number);
  bindProp(P.lineHeight, 'lineHeight', Number);
  bindProp(P.rotate, 'rotate', Number);
  bindProp(P.vertical, 'vertical', Boolean, 'change');
  bindProp(P.x, 'x', (v) => Number(v) || 0);
  bindProp(P.y, 'y', (v) => Number(v) || 0);
  P.align.addEventListener('click', (e) => {
    const v = e.target.dataset?.v;
    const L = selected();
    if (!v || !L) return;
    pushUndo();
    L.align = v;
    renderAll();
  });

  $('fontFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const name = file.name.replace(/\.[^.]+$/, '');
    try {
      const face = new FontFace(name, await file.arrayBuffer());
      await face.load();
      document.fonts.add(face);
      if (!customFonts.some((f) => f.name === name)) customFonts.push({ name, label: name });
      fillFontSelect();
      const L = selected();
      if (L) { pushUndo(); L.font = name; renderAll(); }
    } catch (err) {
      alert('フォントを読み込めませんでした: ' + err.message);
    }
  });

  // ---------- Pointer interactions ----------
  function toStage(e) {
    const r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }

  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const p = toStage(e);
    if (mode) {
      drag = { type: mode, sx: p.x, sy: p.y };
      updateSelRect(p.x, p.y, p.x, p.y);
      selRect.hidden = false;
      stage.setPointerCapture(e.pointerId);
      return;
    }
    const el = e.target.closest('.layer');
    if (!el) { select(null); return; }
    const L = getLayer(+el.dataset.id);
    if (selectedId !== L.id) select(L.id);
    pushUndo();
    if (e.target.classList.contains('handle')) {
      const box = el.firstChild;
      drag = { type: 'resize', L, sx: p.x, sy: p.y, size0: L.size, w: box.offsetWidth, h: box.offsetHeight };
    } else {
      drag = { type: 'move', L, sx: p.x, sy: p.y, x0: L.x, y0: L.y };
    }
    stage.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = toStage(e);
    if (drag.type === 'erase' || drag.type === 'ocr') {
      updateSelRect(drag.sx, drag.sy, p.x, p.y);
    } else if (drag.type === 'move') {
      drag.L.x = Math.round(drag.x0 + p.x - drag.sx);
      drag.L.y = Math.round(drag.y0 + p.y - drag.sy);
      applyLayerStyle(layerEl(drag.L.id), drag.L);
      renderPanel();
    } else if (drag.type === 'resize') {
      const a = (-drag.L.rotate * Math.PI) / 180;
      const dx = p.x - drag.sx, dy = p.y - drag.sy;
      const lx = dx * Math.cos(a) - dy * Math.sin(a);
      const ly = dx * Math.sin(a) + dy * Math.cos(a);
      const t = (lx * drag.w + ly * drag.h) / (drag.w * drag.w + drag.h * drag.h);
      drag.L.size = Math.max(4, Math.round(drag.size0 * (1 + t) * 10) / 10);
      applyLayerStyle(layerEl(drag.L.id), drag.L);
      renderPanel();
    }
  });
  const endDrag = (e) => {
    if (!drag) return;
    if (drag.type === 'erase' || drag.type === 'ocr') {
      const p = toStage(e);
      selRect.hidden = true;
      const x = Math.min(drag.sx, p.x), y = Math.min(drag.sy, p.y);
      const w = Math.abs(p.x - drag.sx), h = Math.abs(p.y - drag.sy);
      if (w > 2 && h > 2) {
        if (drag.type === 'erase') {
          pushUndo(true);
          inpaintRect(x, y, w, h);
        } else {
          runOCR({ x: Math.max(0, x), y: Math.max(0, y), w: Math.min(W, x + w) - Math.max(0, x), h: Math.min(H, y + h) - Math.max(0, y) });
        }
      }
    } else {
      // drop no-op undo entry for simple clicks
      const last = undoStack[undoStack.length - 1];
      if (last && JSON.stringify(last.layers) === JSON.stringify(layers)) { undoStack.pop(); updateUndoBtn(); }
      renderLayerList();
    }
    drag = null;
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('dblclick', (e) => {
    if (e.target.closest('.layer')) { P.text.focus(); P.text.select(); }
  });

  function updateSelRect(x1, y1, x2, y2) {
    Object.assign(selRect.style, {
      left: Math.min(x1, x2) + 'px', top: Math.min(y1, y2) + 'px',
      width: Math.abs(x2 - x1) + 'px', height: Math.abs(y2 - y1) + 'px',
      borderWidth: 2 / scale + 'px',
    });
  }

  function setMode(m) {
    mode = m;
    btn.erase.classList.toggle('active', m === 'erase');
    btn.ocrRect.classList.toggle('active', m === 'ocr');
    stage.classList.toggle('erase-mode', !!m);
    selRect.classList.toggle('ocr', m === 'ocr');
  }
  btn.erase.addEventListener('click', () => setMode(mode === 'erase' ? null : 'erase'));
  btn.ocrRect.addEventListener('click', () => setMode(mode === 'ocr' ? null : 'ocr'));

  // compare (hold)
  const showOrig = (on) => {
    if (!originalCanvas) return;
    originalCanvas.style.display = on ? 'block' : 'none';
    layersEl.style.visibility = on ? 'hidden' : '';
  };
  btn.compare.addEventListener('pointerdown', () => showOrig(true));
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.compare.addEventListener(ev, () => showOrig(false)));

  // keyboard
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) {
      e.preventDefault(); undo(); return;
    }
    if (typing) return;
    const L = selected();
    if (e.key === 'Escape') { setMode(null); select(null); return; }
    if (!L) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelected(); return; }
    const step = e.shiftKey ? 10 : 1;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (d) {
      e.preventDefault();
      pushUndoCoalesced();
      L.x += d[0]; L.y += d[1];
      renderAll();
    }
  });

  // ---------- Image processing ----------
  // Fill a rectangle by interpolating colors from its surrounding border (simple inpainting).
  function inpaintRect(rx, ry, rw, rh) {
    const x0 = Math.max(0, Math.floor(rx)), y0 = Math.max(0, Math.floor(ry));
    const x1 = Math.min(W, Math.ceil(rx + rw)), y1 = Math.min(H, Math.ceil(ry + rh));
    if (x1 <= x0 || y1 <= y0) return;
    const B = 3;
    const ex0 = Math.max(0, x0 - B), ey0 = Math.max(0, y0 - B);
    const ex1 = Math.min(W, x1 + B), ey1 = Math.min(H, y1 + B);
    const ew = ex1 - ex0, eh = ey1 - ey0;
    const img = baseCtx.getImageData(ex0, ey0, ew, eh);
    const d = img.data;
    const idx = (x, y) => ((y - ey0) * ew + (x - ex0)) * 4;
    const sample = (x, y, dx, dy) => {
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let k = 1; k <= B; k++) {
        const xx = x + dx * k, yy = y + dy * k;
        if (xx < ex0 || xx >= ex1 || yy < ey0 || yy >= ey1) break;
        const i = idx(xx, yy);
        r += d[i]; g += d[i + 1]; b += d[i + 2]; a += d[i + 3]; n++;
      }
      return n ? [r / n, g / n, b / n, a / n] : null;
    };
    const w = x1 - x0, h = y1 - y0;
    const left = [], right = [], top = [], bottom = [];
    for (let j = 0; j < h; j++) { left[j] = sample(x0, y0 + j, -1, 0); right[j] = sample(x1 - 1, y0 + j, 1, 0); }
    for (let i = 0; i < w; i++) { top[i] = sample(x0 + i, y0, 0, -1); bottom[i] = sample(x0 + i, y1 - 1, 0, 1); }
    if (![...left, ...right, ...top, ...bottom].some(Boolean)) return;
    for (let j = 0; j < h; j++) {
      const y = y0 + j;
      for (let i = 0; i < w; i++) {
        const x = x0 + i;
        const cands = [
          [left[j], x - x0 + 1], [right[j], x1 - x],
          [top[i], y - y0 + 1], [bottom[i], y1 - y],
        ];
        let r = 0, g = 0, b = 0, a = 0, ws = 0;
        for (const [c, dist] of cands) {
          if (!c) continue;
          const wt = 1 / (dist * dist);
          r += c[0] * wt; g += c[1] * wt; b += c[2] * wt; a += c[3] * wt; ws += wt;
        }
        const k = idx(x, y);
        d[k] = r / ws; d[k + 1] = g / ws; d[k + 2] = b / ws; d[k + 3] = a / ws;
      }
    }
    baseCtx.putImageData(img, ex0, ey0);
  }

  // Estimate text color inside bbox: pixels most different from the surrounding border color.
  function estimateTextColor(x0, y0, x1, y1) {
    const ex0 = Math.max(0, x0 - 3), ey0 = Math.max(0, y0 - 3);
    const ex1 = Math.min(W, x1 + 3), ey1 = Math.min(H, y1 + 3);
    const ew = ex1 - ex0, eh = ey1 - ey0;
    if (ew <= 0 || eh <= 0) return '#000000';
    const d = baseCtx.getImageData(ex0, ey0, ew, eh).data;
    let br = 0, bg = 0, bb = 0, bn = 0;
    const inside = [];
    for (let y = ey0; y < ey1; y++) {
      for (let x = ex0; x < ex1; x++) {
        const i = ((y - ey0) * ew + (x - ex0)) * 4;
        if (x < x0 || x >= x1 || y < y0 || y >= y1) {
          br += d[i]; bg += d[i + 1]; bb += d[i + 2]; bn++;
        } else inside.push(i);
      }
    }
    if (!bn || !inside.length) return '#000000';
    br /= bn; bg /= bn; bb /= bn;
    const scored = inside.map((i) => {
      const dr = d[i] - br, dg = d[i + 1] - bg, db = d[i + 2] - bb;
      return [dr * dr + dg * dg + db * db, i];
    }).sort((a, b) => b[0] - a[0]);
    const take = scored.slice(0, Math.max(1, Math.floor(scored.length * 0.15)));
    let r = 0, g = 0, b = 0;
    for (const [, i] of take) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const hex = (v) => Math.round(v / take.length).toString(16).padStart(2, '0');
    return '#' + hex(r) + hex(g) + hex(b);
  }

  // ---------- OCR ----------
  const CJK = '　-〿぀-ヿ㐀-鿿豈-﫿＀-￯';
  const cleanText = (t) =>
    t.replace(new RegExp(`([${CJK}])\\s+(?=[${CJK}])`, 'g'), '$1').replace(/\s+$/g, '').replace(/^\s+/g, '');

  function showProgress(text, ratio) {
    $('progress').hidden = false;
    $('progressText').textContent = text;
    $('progressBar').style.width = Math.round((ratio || 0) * 100) + '%';
  }
  const hideProgress = () => ($('progress').hidden = true);

  const STATUS_JA = {
    'loading tesseract core': 'OCRエンジンを読み込み中',
    'initializing tesseract': 'OCRエンジンを初期化中',
    'loading language traineddata': '言語データを読み込み中（初回は時間がかかります）',
    'initializing api': '初期化中',
    'recognizing text': '文字を認識中',
  };

  let workerPromise = null;
  let logger = () => {};
  function getWorker() {
    if (!workerPromise) {
      workerPromise = Tesseract.createWorker(['jpn', 'jpn_vert', 'eng'], 1, { logger: (m) => logger(m) });
      workerPromise.catch(() => (workerPromise = null));
    }
    return workerPromise;
  }

  // Crop a region (upscaled when small, with a margin filled by the edge color) for better OCR accuracy.
  function cropForOCR(r) {
    const f = Math.max(1, Math.min(4, 120 / r.h, 1600 / Math.max(r.w, r.h)));
    const m = Math.round(Math.min(r.w, r.h) * f * 0.15) + 10;
    const c = document.createElement('canvas');
    c.width = Math.round(r.w * f) + m * 2;
    c.height = Math.round(r.h * f) + m * 2;
    const ctx = c.getContext('2d');
    const d = baseCtx.getImageData(Math.floor(r.x), Math.floor(r.y), Math.max(1, Math.round(r.w)), Math.max(1, Math.round(r.h))).data;
    const iw = Math.max(1, Math.round(r.w)), ih = Math.max(1, Math.round(r.h));
    let cr = 0, cg = 0, cb = 0, n = 0;
    for (let x = 0; x < iw; x++) for (const y of [0, ih - 1]) { const i = (y * iw + x) * 4; cr += d[i]; cg += d[i + 1]; cb += d[i + 2]; n++; }
    for (let y = 0; y < ih; y++) for (const x of [0, iw - 1]) { const i = (y * iw + x) * 4; cr += d[i]; cg += d[i + 1]; cb += d[i + 2]; n++; }
    ctx.fillStyle = `rgb(${cr / n},${cg / n},${cb / n})`;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(baseCanvas, r.x, r.y, r.w, r.h, m, m, r.w * f, r.h * f);
    return { canvas: c, f, m };
  }

  btn.ocr.addEventListener('click', () => { setMode(null); runOCR(null); });

  async function runOCR(region) {
    if (typeof Tesseract === 'undefined') { alert('OCRライブラリを読み込めませんでした。ネットワーク接続を確認してください。'); return; }
    if (region && (region.w < 4 || region.h < 4)) return;
    showProgress('準備中...', 0);
    logger = (m) => showProgress(STATUS_JA[m.status] || m.status, m.progress);
    try {
      const worker = await getWorker();
      let src = baseCanvas, f = 1, m = 0, ox = 0, oy = 0;
      if (region) {
        ({ canvas: src, f, m } = cropForOCR(region));
        ox = region.x; oy = region.y;
      }
      const dir = $('ocrDir').value; // auto | h | v
      // PSM 3: automatic layout (detects vertical columns), 5: vertical block, 6: horizontal block
      const psms = !region ? ['3']
        : dir === 'h' ? ['6'] : dir === 'v' ? ['5']
        : ['3', region.h > region.w * 1.2 ? '5' : '6'];
      let data;
      for (const psm of psms) {
        await worker.setParameters({ tessedit_pageseg_mode: psm });
        ({ data } = await worker.recognize(src));
        if ((data.lines || []).some((l) => l.text.trim() && l.confidence > 20)) break;
      }
      const map = (b) => {
        const x0 = Math.round(ox + (b.x0 - m) / f), y0 = Math.round(oy + (b.y0 - m) / f);
        const x1 = Math.round(ox + (b.x1 - m) / f), y1 = Math.round(oy + (b.y1 - m) / f);
        return {
          x0: Math.max(0, x0), y0: Math.max(0, y0), x1: Math.min(W, x1), y1: Math.min(H, y1),
        };
      };
      const lines = (data.lines || [])
        .map((l) => ({ text: cleanText(l.text || ''), bbox: map(l.bbox), conf: l.confidence }))
        .filter((l) => l.text && l.conf > (region ? 20 : 35) && l.bbox.x1 - l.bbox.x0 > 3 && l.bbox.y1 - l.bbox.y0 > 3);
      if (!lines.length) {
        hideProgress();
        alert(region ? '選択した範囲に文字が見つかりませんでした。範囲を少し広めに選んで試してください。'
          : '文字が見つかりませんでした。「範囲で文字検出」や「範囲を消す」+「テキスト追加」も試してください。');
        return;
      }

      showProgress('文字を消去して編集用テキストを作成中...', 1);
      pushUndo(true);
      try { await document.fonts.load(`400 40px "${DEFAULT_FONT}"`, lines.map((l) => l.text).join('')); } catch (_) {}

      const created = [];
      for (const l of lines) {
        const { x0, y0, x1, y1 } = l.bbox;
        const bw = x1 - x0, bh = y1 - y0;
        const color = estimateTextColor(x0, y0, x1, y1);
        const hasCJK = new RegExp(`[${CJK}]`).test(l.text);
        const nChars = Array.from(l.text).length;
        const vertical = dir === 'v' ? hasCJK : dir === 'h' ? false : nChars >= 2 && bh > bw * 1.3;
        let L;
        if (vertical) {
          L = addLayer({ text: l.text, x: x0, y: y0, size: Math.round(bw / 0.92), color, vertical: true });
        } else {
          const hasDesc = /[gjpqy]/.test(l.text);
          const size = hasCJK ? bh / 0.9 : hasDesc ? bh / 0.95 : bh / 0.75;
          L = addLayer({ text: l.text, x: x0, y: y0, size: Math.round(size), color });
        }
        created.push({ L, bw, bh, x0, y0, hasCJK, vertical });
      }
      // erase all detected regions after colors have been sampled
      for (const c of created) {
        const pad = Math.max(2, Math.round((c.vertical ? c.bw : c.bh) * 0.12));
        inpaintRect(c.x0 - pad, c.y0 - pad, c.bw + pad * 2, c.bh + pad * 2);
      }
      renderLayers();
      // refine: match rendered width to detected width
      for (const c of created) {
        const box = layerEl(c.L.id).firstChild;
        if (c.vertical) {
          // match rendered column length to the detected length
          const h = box.offsetHeight;
          if (h > 0) {
            const ratio = c.bh / h;
            if (ratio > 0.5 && ratio < 2) c.L.size = Math.round(c.L.size * Math.sqrt(ratio));
          }
          const colW = c.L.size * c.L.lineHeight;
          c.L.x = Math.round(c.x0 + c.bw / 2 - colW / 2);
          c.L.y = Math.round(c.y0 - c.L.size * 0.06);
          continue;
        }
        const w = box.offsetWidth;
        if (w > 0) {
          const ratio = c.bw / w;
          if (ratio > 0.5 && ratio < 2) c.L.size = Math.round(c.L.size * Math.sqrt(ratio));
        }
        c.L.y = Math.round(c.y0 - c.L.size * (c.hasCJK ? 0.15 : 0.2));
      }
      selectedId = created[0]?.L.id ?? null;
      renderAll();
      hideProgress();
    } catch (err) {
      console.error(err);
      hideProgress();
      alert('文字の検出に失敗しました: ' + (err.message || err));
    }
  }

  // ---------- Export ----------
  function drawLayer(ctx, L) {
    if (!L.visible || !L.text) return;
    const el = layerEl(L.id);
    const box = el.firstChild;
    const boxW = box.offsetWidth, boxH = box.offsetHeight;
    ctx.save();
    ctx.translate(L.x, L.y);
    if (L.rotate) ctx.rotate((L.rotate * Math.PI) / 180);
    ctx.font = `${L.italic ? 'italic ' : ''}${L.bold ? 700 : 400} ${L.size}px ${cssFamily(L.font)}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = L.spacing + 'px';
    ctx.fillStyle = L.color;
    ctx.strokeStyle = L.strokeColor;
    ctx.lineWidth = L.stroke * 2;
    ctx.lineJoin = 'round';
    const lh = L.size * L.lineHeight;
    const lines = L.text.split('\n');
    const draw = (t, x, y) => {
      if (L.stroke > 0) ctx.strokeText(t, x, y);
      ctx.fillText(t, x, y);
    };
    if (!L.vertical) {
      const m = ctx.measureText('Hgあ');
      const asc = m.fontBoundingBoxAscent ?? L.size * 0.88;
      const desc = m.fontBoundingBoxDescent ?? L.size * 0.12;
      const baseOff = (lh - (asc + desc)) / 2 + asc;
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      lines.forEach((line, i) => {
        const w = ctx.measureText(line).width;
        const x = L.align === 'center' ? (boxW - w) / 2 : L.align === 'right' ? boxW - w : 0;
        draw(line, x, i * lh + baseOff);
      });
    } else {
      const m = ctx.measureText('Hgあ');
      const asc = m.fontBoundingBoxAscent ?? L.size * 0.88;
      const desc = m.fontBoundingBoxDescent ?? L.size * 0.12;
      const by = (asc - desc) / 2; // baseline offset from the glyph cell's center (same as CSS line-height:1)
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'center';
      for (const g of layoutVertical(L).glyphs) {
        ctx.save();
        ctx.translate(g.cx + g.dx, g.cy + g.dy);
        if (g.rot) ctx.rotate((g.rot * Math.PI) / 180);
        if (g.sx !== 1) ctx.scale(g.sx, 1);
        if ('letterSpacing' in ctx) ctx.letterSpacing = (g.spacing || 0) + 'px';
        draw(g.text, 0, by);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  btn.export.addEventListener('click', async () => {
    showProgress('画像を書き出し中...', 1);
    try {
      await Promise.all(layers.filter((L) => L.visible).map((L) =>
        document.fonts.load(`${L.italic ? 'italic ' : ''}${L.bold ? 700 : 400} ${L.size}px ${cssFamily(L.font)}`, L.text).catch(() => {})));
      const out = document.createElement('canvas');
      out.width = W; out.height = H;
      const ctx = out.getContext('2d');
      ctx.drawImage(baseCanvas, 0, 0);
      layers.forEach((L) => drawLayer(ctx, L));
      const blob = await new Promise((res) => out.toBlob(res, 'image/png'));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'edited-image.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (err) {
      alert('保存に失敗しました: ' + err.message);
    } finally {
      hideProgress();
    }
  });

  window.addEventListener('resize', () => { if (W && scale) renderLayers(); });
  renderAll();
})();
