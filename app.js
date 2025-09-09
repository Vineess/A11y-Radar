/* A11y Radar v1 — HTML/CSS/JS puro
 * Checks: contraste (WCAG), img alt, form labels, accessible name de links/botões,
 * links inválidos, ordem de headings, tabindex positivo.
 * Destaque via overlay sem interferir no layout.
 */

const IGNORE = '[data-a11y-radar-ignore]';
const panel = document.getElementById('radar-panel');
const layer = document.getElementById('radar-layer');
const scanBtn = document.getElementById('scanBtn');
const clearBtn = document.getElementById('clearBtn');
const cbSim = document.getElementById('cbSim');
const toggleBoxes = document.getElementById('toggleBoxes');
const issuesWrap = document.getElementById('issues');
const toggleDemoBtn = document.getElementById('toggleDemo');

const counters = {
  contrast: document.getElementById('count-contrast'),
  alt: document.getElementById('count-alt'),
  label: document.getElementById('count-label'),
  linkname: document.getElementById('count-linkname'),
  linkhref: document.getElementById('count-linkhref'),
  headings: document.getElementById('count-headings'),
  tabindex: document.getElementById('count-tabindex'),
};

let activeBoxes = [];
let results = null;

scanBtn.addEventListener('click', async () => {
  clearHighlights();
  results = await runScan();
  renderIssues(results);
  drawHighlightsFromResults(results);
});

clearBtn.addEventListener('click', () => {
  clearHighlights();
  results = null;
  issuesWrap.innerHTML = '';
  Object.values(counters).forEach(el => el.textContent = '0');
});

cbSim.addEventListener('change', () => {
  document.body.classList.remove('cb-protanopia','cb-deuteranopia','cb-tritanopia');
  const v = cbSim.value;
  if (v !== 'none') document.body.classList.add(`cb-${v}`);
});

toggleBoxes.addEventListener('change', () => {
  layer.style.display = toggleBoxes.checked ? 'block' : 'none';
});

toggleDemoBtn.addEventListener('click', () => {
  const demo = document.getElementById('demo');
  if (!demo) return;
  demo.style.display = demo.style.display === 'none' ? '' : 'none';
});

/* ----------------- Scanner ----------------- */

async function runScan(){
  const issues = {
    contrast: [],
    alt: [],
    label: [],
    linkname: [],
    linkhref: [],
    headings: [],
    tabindex: [],
  };

  const candidates = [...document.querySelectorAll('body *:not(script):not(style)')]
    .filter(el => !el.closest(IGNORE));

  // CONTRASTE (para elementos com texto visível)
  for (const el of candidates){
    if (!isVisible(el)) continue;
    const text = getOwnVisibleText(el);
    if (!text) continue;

    const style = getComputedStyle(el);
    const fg = parseColor(style.color);
    if (!fg) continue;

    const bg = getEffectiveBackground(el);
    const ratio = contrastRatio(fg, bg);
    const fontPx = parseFloat(style.fontSize || '16');
    const weight = parseInt(style.fontWeight || '400', 10);
    const isLarge = fontPx >= 24 || (fontPx >= 18.66 && weight >= 700);

    const minReq = isLarge ? 3.0 : 4.5;
    if (ratio + 1e-6 < minReq){
      issues.contrast.push({
        el, ratio: round2(ratio), required: minReq, text: text.slice(0,80)
      });
    }
  }

  // IMG ALT
  for (const img of document.querySelectorAll('img')){
    if (img.closest(IGNORE)) continue;
    if (!isVisible(img)) continue;
    const alt = img.getAttribute('alt');
    const decorative = img.getAttribute('role') === 'presentation' || img.getAttribute('aria-hidden') === 'true';
    if ((alt == null || alt === '') && !decorative){
      issues.alt.push({ el: img, msg: 'Imagem sem alt' });
    }
  }

  // FORM LABELS
  const formControls = [...document.querySelectorAll('input, select, textarea')]
    .filter(el => !el.closest(IGNORE))
    .filter(el => el.getAttribute('type') !== 'hidden' && !el.disabled);
  for (const ctrl of formControls){
    if (!isVisible(ctrl)) continue;
    if (!hasAccessibleName(ctrl)){
      issues.label.push({ el: ctrl, msg: 'Campo de formulário sem label/nome acessível' });
    }
  }

  // Accessible name de links/botões
  const links = [...document.querySelectorAll('a[href]')].filter(el => !el.closest(IGNORE));
  const buttons = [...document.querySelectorAll('button')].filter(el => !el.closest(IGNORE));
  for (const a of links){
    if (!isVisible(a)) continue;
    if (!hasAccessibleName(a)){
      issues.linkname.push({ el: a, msg: 'Link sem nome acessível' });
    }
  }
  for (const b of buttons){
    if (!isVisible(b)) continue;
    if (!hasAccessibleName(b)){
      issues.linkname.push({ el: b, msg: 'Botão sem nome acessível' });
    }
  }

  // Links problemáticos
  for (const a of links){
    const href = (a.getAttribute('href') || '').trim().toLowerCase();
    if (href === '#' || href.startsWith('javascript:')){
      issues.linkhref.push({ el: a, msg: `Link com href inseguro: "${href || '#'}"` });
    }
  }

  // Heading order
  const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
    .filter(el => !el.closest(IGNORE));
  let prev = 0;
  for (const h of headings){
    const level = parseInt(h.tagName.slice(1), 10);
    if (prev && level - prev > 1){
      issues.headings.push({ el: h, msg: `Salto de heading H${prev} → H${level}` });
    }
    prev = level;
  }

  // Tabindex positivo
  const tabbables = [...document.querySelectorAll('[tabindex]')].filter(el => !el.closest(IGNORE));
  for (const t of tabbables){
    const idx = parseInt(t.getAttribute('tabindex') || '0', 10);
    if (idx > 0) issues.tabindex.push({ el: t, msg: `tabindex positivo (${idx})` });
  }

  return issues;
}

/* ----------------- Render & overlay ----------------- */

function renderIssues(issues){
  issuesWrap.innerHTML = '';
  const groups = [
    ['contrast','Contraste','error'],
    ['alt','IMG alt','error'],
    ['label','Form labels','error'],
    ['linkname','Nome de link/botão','error'],
    ['linkhref','Link alvo','warn'],
    ['headings','Headings','warn'],
    ['tabindex','Tabindex +','warn'],
  ];

  groups.forEach(([key, title, tone]) => {
    const list = issues[key];
    counters[key].textContent = String(list.length);

    const card = document.createElement('div');
    card.className = 'issue';
    card.innerHTML = `
      <div class="title">
        <strong>${title}</strong>
        <span class="badge ${tone}">${list.length}</span>
      </div>
      <div class="items"></div>
    `;
    const items = card.querySelector('.items');
    card.querySelector('.title').addEventListener('click', () => {
      card.classList.toggle('open');
    });

    list.forEach((it, i) => {
      const el = document.createElement('div');
      const path = getNodePath(it.el);
      const msg = it.msg ?? (key === 'contrast'
        ? `Razão ${it.ratio}:1 (min ${it.required}:1) — "${it.text}"`
        : '');
      el.className = 'item';
      el.innerHTML = `
        <div class="msg">
          <div>${escapeHtml(msg || title)}</div>
          <div class="muted">${escapeHtml(path)}</div>
        </div>
        <div class="actions">
          <button class="ghost" data-act="focus">👁️</button>
          <button class="ghost" data-act="hint">💡</button>
        </div>
      `;
      el.querySelector('[data-act="focus"]').addEventListener('click', () => {
        focusElement(it.el);
        drawHighlights([it.el], key);
      });
      el.querySelector('[data-act="hint"]').addEventListener('click', () => {
        showHint(key, it);
      });
      items.appendChild(el);
    });

    issuesWrap.appendChild(card);
    if (list.length) card.classList.add('open');
  });
}

function drawHighlightsFromResults(issues){
  clearHighlights();
  const buckets = Object.values(issues).flat();
  const els = buckets.map(b => b.el).filter(Boolean);
  if (els.length) drawHighlights(els);
}

function drawHighlights(els, label='Issue'){
  if (!toggleBoxes.checked) return;
  clearHighlights();
  const rects = els.map(el => {
    try{
      const r = el.getBoundingClientRect();
      return { el, r };
    }catch{
      return null;
    }
  }).filter(Boolean);

  for (const {el, r} of rects){
    const box = document.createElement('div');
    box.className = 'radar-box';
    box.style.left = `${Math.max(0, r.left + window.scrollX - 2)}px`;
    box.style.top = `${Math.max(0, r.top + window.scrollY - 2)}px`;
    box.style.width = `${Math.max(0, r.width + 4)}px`;
    box.style.height = `${Math.max(0, r.height + 4)}px`;
    const tag = document.createElement('div');
    tag.className = 'label';
    tag.textContent = label;
    box.appendChild(tag);
    layer.appendChild(box);
    activeBoxes.push({ el, box });
  }
}

function clearHighlights(){
  activeBoxes.forEach(x => x.box.remove());
  activeBoxes = [];
}

/* acompanha scroll/resize */
['scroll','resize'].forEach(ev => window.addEventListener(ev, () => {
  if (!activeBoxes.length) return;
  const els = activeBoxes.map(x => x.el);
  drawHighlights(els);
}));

/* ----------------- Helpers de análise ----------------- */

function isVisible(el){
  const cs = getComputedStyle(el);
  if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function getOwnVisibleText(el){
  // captura nós de texto diretos (ignora filhos que já terão sua própria avaliação)
  let text = '';
  for (const node of el.childNodes){
    if (node.nodeType === Node.TEXT_NODE){
      text += node.nodeValue;
    }
  }
  text = (text || '').replace(/\s+/g, ' ').trim();
  return text;
}

function parseColor(cssColor){
  // espera "rgb(a)" ou "#rrggbb[a]"
  const ctx = parseColor._ctx || (parseColor._ctx = document.createElement('canvas').getContext('2d'));
  ctx.fillStyle = cssColor;
  const v = ctx.fillStyle; // normaliza
  // agora ctx.fillStyle é rgb(a) ou #rrggbb
  const m = v.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (m){
    const hex = m[1];
    const r = parseInt(hex.slice(0,2),16);
    const g = parseInt(hex.slice(2,4),16);
    const b = parseInt(hex.slice(4,6),16);
    const a = m[2] ? parseInt(m[2],16)/255 : 1;
    return [r,g,b,a];
  }
  const m2 = v.match(/^rgba?\((.+)\)$/);
  if (m2){
    const parts = m2[1].split(',').map(s=>s.trim());
    const [r,g,b] = parts.slice(0,3).map(Number);
    const a = parts[3] != null ? Number(parts[3]) : 1;
    return [r,g,b,a];
  }
  return null;
}

function getEffectiveBackground(el){
  // sobe na árvore até achar um bg não totalmente transparente
  let cur = el;
  while (cur){
    const cs = getComputedStyle(cur);
    const bg = parseColor(cs.backgroundColor);
    if (bg && bg[3] > 0.01) return bg;
    cur = cur.parentElement;
  }
  // fallback
  return [255,255,255,1];
}

function relLuminance([r,g,b]){
  // sRGB → linear
  const sr = [r,g,b].map(v => {
    v /= 255;
    return v <= 0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4);
  });
  return 0.2126*sr[0] + 0.7152*sr[1] + 0.0722*sr[2];
}
function contrastRatio(fg, bg){
  const L1 = relLuminance(fg);
  const L2 = relLuminance(bg);
  const lighter = Math.max(L1,L2), darker = Math.min(L1,L2);
  return round2((lighter + 0.05)/(darker + 0.05));
}
function round2(n){ return Math.round(n*100)/100 }

function hasAccessibleName(el){
  // heurística simples de nome acessível
  // 1) aria-label
  const aria = (el.getAttribute('aria-label') || '').trim();
  if (aria) return true;

  // 2) aria-labelledby
  const ll = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
  for (const id of ll){
    const ref = document.getElementById(id);
    if (ref && (ref.innerText || ref.textContent).trim()) return true;
  }

  // 3) label for/id
  const id = el.getAttribute('id');
  if (id){
    const lbl = document.querySelector(`label[for="${CSS.escape(id)}"]`);
    if (lbl && (lbl.innerText || lbl.textContent).trim()) return true;
  }

  // 4) label como ancestral
  if (el.closest('label')) return true;

  // 5) conteúdo textual próprio
  const txt = (el.innerText || el.textContent || '').replace(/\s+/g,' ').trim();
  if (txt) return true;

  // 6) imagem com alt dentro do link/botão
  const img = el.querySelector('img[alt]');
  if (img && (img.getAttribute('alt') || '').trim()) return true;

  // 7) title
  const title = (el.getAttribute('title') || '').trim();
  if (title) return true;

  return false;
}

function focusElement(el){
  try{
    el.scrollIntoView({ behavior:'smooth', block:'center' });
    el.focus?.({ preventScroll: true });
  }catch{}
}

function getNodePath(el){
  if (!el || !el.tagName) return '';
  const parts = [];
  let cur = el;
  while (cur && cur.nodeType === 1 && parts.length < 5){
    let part = cur.tagName.toLowerCase();
    if (cur.id) { part += `#${cur.id}`; parts.unshift(part); break; }
    const cls = (cur.className || '').toString().trim().split(/\s+/).filter(Boolean).slice(0,2);
    if (cls.length) part += '.' + cls.join('.');
    parts.unshift(part);
    cur = cur.parentElement;
  }
  return parts.join(' > ');
}

function escapeHtml(s){ return (s||'').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])) }

/* ----------------- Fim ----------------- */
