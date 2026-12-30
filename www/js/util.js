export const $ = (s, r = document) => r.querySelector(s);

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  let value;
  if (props) {
    for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'value') value = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'checked' || k === 'disabled' || k === 'hidden' || k === 'muted') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  add(el, kids);
  if (value !== undefined) el.value = value;
  return el;
}
export const em = { on: false };
const stripEm = (s) => s.replace(/✅/g, '✓').replace(/❌/g, '✗').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '');
function add(el, kids) {
  for (const c of kids) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) add(el, c);
    else el.append(c.nodeType ? c : document.createTextNode(em.on ? String(c) : stripEm(String(c))));
  }
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const nf = (n) => Math.round(+n || 0).toLocaleString('en-US');
export const f1 = (n) => String(Math.round((+n || 0) * 10) / 10);

const AR = '٠١٢٣٤٥٦٧٨٩';
export function num(v) {
  const s = String(v == null ? '' : v).replace(/[٠-٩]/g, (d) => AR.indexOf(d)).replace(/[٫,]/g, '.');
  const x = parseFloat(s);
  return isFinite(x) && x > 0 ? x : 0;
}

const pad = (n) => String(n).padStart(2, '0');
export const dkey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
export function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
export const startOfWeek = (d) => addDays(d, -d.getDay());
export const sameDay = (a, b) => dkey(a) === dkey(b);
export function todayD() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }

export const WD = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const WS = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
export const daysText = (n) => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n + ' أيام');
export function dateLabel(d) {
  try { return d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' }); }
  catch (e) { return dkey(d); }
}
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

export const MI = { k: '⚡', p: '🥩', c: '🍞', f: '🥜', w: '🚰' };
