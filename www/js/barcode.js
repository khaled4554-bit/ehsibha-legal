// الباركود: مسح بالكاميرا ← بحث في منتجاتك المحفوظة ← بحث في Open Food Facts ← إدخال يدوي مرة وحدة.
import { h, num, nf, f1, dkey } from './util.js';
import { S, mutate } from './store.js';
import { sheet, field, toast, icon, ui } from './ui.js';
import { plugin, isNative } from './native.js';
import { addMeal } from './data.js';

const OFF = 'https://world.openfoodfacts.org/api/v2/product/';

// تحويل رد Open Food Facts إلى منتج جاهز. دالة نقية (تُختبر بدون شبكة).
export function parseOFF(j) {
  if (!j || j.status !== 1 || !j.product) return null;
  const p = j.product; const n = p.nutriments || {};
  let kcal = n['energy-kcal_100g'];
  if (kcal == null && n['energy-kj_100g'] != null) kcal = n['energy-kj_100g'] / 4.184;
  if (kcal == null && n.energy_100g != null) kcal = n.energy_100g / 4.184;
  const out = {
    n: [p.product_name_ar || p.product_name || '', p.brands ? String(p.brands).split(',')[0] : ''].filter(Boolean).join(' - '),
    b: 100, u: 'جم', k: kcal, p: n.proteins_100g, c: n.carbohydrates_100g, f: n.fat_100g, qty: 0, off: true,
  };
  const m = String(p.quantity || '').replace(/,/g, '.').match(/([\d.]+)\s*(ml|مل|cl|l|ل|g|جم|kg|كجم)\b/i);
  if (m) {
    const v = parseFloat(m[1]); const u = m[2].toLowerCase();
    if (u === 'ml' || u === 'مل') { out.u = 'مل'; out.qty = v; }
    else if (u === 'cl') { out.u = 'مل'; out.qty = v * 10; }
    else if (u === 'l' || u === 'ل') { out.u = 'مل'; out.qty = v * 1000; }
    else if (u === 'g' || u === 'جم') { out.qty = v; }
    else if (u === 'kg' || u === 'كجم') { out.qty = v * 1000; }
  }
  return out;
}

async function fetchOFF(code) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(OFF + encodeURIComponent(code) + '.json?fields=product_name,product_name_ar,brands,quantity,nutriments', { signal: ctl.signal });
    if (!r.ok) return { err: true };
    return { p: parseOFF(await r.json()) };
  } catch (e) { return { err: true }; } finally { clearTimeout(t); }
}

export function openBarcode() {
  let stream = null; let timer = null;
  const video = h('video', { class: 'cam', playsinline: true, style: { display: 'none' } });
  video.muted = true;
  const stopCam = () => { clearInterval(timer); timer = null; if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } video.style.display = 'none'; };
  const msg = h('div', { class: 'hint' });
  const out = h('div');
  const code = h('input', { inputmode: 'numeric', dir: 'ltr', placeholder: 'رقم الباركود' });
  const photo = h('input', { type: 'file', accept: 'image/*', capture: 'environment', style: { display: 'none' } });
  const sh = sheet({ title: 'باركود منتج', body: [], onClose: stopCam });

  const setMsg = (t) => { msg.textContent = t || ''; };

  // ---------- المسح ----------
  async function scanNative() {
    const BS = plugin('BarcodeScanner');
    if (!BS) return false;
    try {
      try { await BS.requestPermissions(); } catch (e) { /* ignore */ }
      const r = await BS.scan();
      const v = r && r.barcodes && r.barcodes[0] && r.barcodes[0].rawValue;
      if (v) { code.value = v; lookup(); }
      return true;
    } catch (e) { setMsg('ما قدرت أشغّل الكاميرا. تأكد من السماح للتطبيق بالكاميرا، أو اكتب الرقم.'); return true; }
  }
  async function scanLive() {
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices) return false;
    try {
      const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      video.srcObject = stream; video.style.display = 'block'; await video.play();
      setMsg('وجّه الكاميرا على الباركود...');
      timer = setInterval(async () => {
        try {
          const r = await det.detect(video);
          if (r && r.length) { code.value = r[0].rawValue; stopCam(); setMsg(''); lookup(); }
        } catch (e) { /* ignore */ }
      }, 400);
      return true;
    } catch (e) { stopCam(); return false; }
  }
  async function scanPhoto(file) {
    if (!file) return;
    if (!('BarcodeDetector' in window)) { setMsg('هذا الجهاز ما يقرأ الباركود من الصور. اكتب الرقم يدوياً.'); return; }
    try {
      const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
      const r = await det.detect(await createImageBitmap(file));
      if (r && r.length) { code.value = r[0].rawValue; setMsg(''); lookup(); } else setMsg('ما قدرت أقرأ الباركود من الصورة. قرّب أكثر أو اكتب الرقم.');
    } catch (e) { setMsg('ما قدرت أقرأ الصورة. اكتب الرقم يدوياً.'); }
  }
  async function scan() {
    setMsg('');
    if (isNative() && await scanNative()) return;
    if (await scanLive()) return;
    photo.click();
  }
  photo.onchange = () => scanPhoto(photo.files && photo.files[0]);

  // ---------- البحث ----------
  async function lookup() {
    const c = String(code.value || '').replace(/\D/g, '');
    if (!c) { setMsg('اكتب رقم الباركود أو امسحه.'); return; }
    code.value = c; out.replaceChildren(); setMsg('');
    if (S.prods[c]) { showUse(c, S.prods[c], false); return; }
    setMsg('⏳ أبحث عن المنتج...');
    const r = await fetchOFF(c);
    setMsg('');
    if (r.p) {
      const p = r.p;
      const complete = [p.k, p.p, p.c, p.f].every((v) => v != null);
      if (complete && p.n) { showUse(c, p, true); return; }
      setMsg('لقيت المنتج لكن بياناته ناقصة. كمّلها وتنحفظ.');
      showForm(c, p); return;
    }
    setMsg(r.err ? 'ما قدرت أتصل بقاعدة المنتجات. أدخل القيم يدوياً مرة وحدة وتنحفظ.' : 'المنتج مو موجود في قاعدة المنتجات. أدخل قيمه من الملصق مرة وحدة وتنحفظ.');
    showForm(c, null);
  }

  // ---------- نموذج المنتج ----------
  function showForm(c, p) {
    const name = h('input', { value: p && p.n || '', placeholder: 'مثال: حليب بروتين' });
    const basis = h('input', { inputmode: 'decimal', value: String(p && p.b || 100) });
    const unit = h('select', {}, h('option', { value: 'مل' }, 'مل'), h('option', { value: 'جم' }, 'جم'));
    unit.value = (p && p.u) || 'مل';
    const mk = (v) => h('input', { inputmode: 'decimal', value: v != null && v !== '' ? f1(v) : '' });
    const k = mk(p && p.k); const pr = mk(p && p.p); const cb = mk(p && p.c); const fa = mk(p && p.f);
    out.replaceChildren(h('div', { class: 'card', style: { background: 'var(--bg)' } },
      field('اسم المنتج', name),
      h('div', { class: 'hint' }, 'اكتب القيم زي ما هي على الملصق، ولأي كمية مكتوبة (مثلاً لكل 100 مل، أو لكل العلبة).'),
      h('div', { class: 'g2' }, field('القيم لكل', basis), field('الوحدة', unit)),
      h('div', { class: 'g2' }, field('سعرات (kcal)', k), field('بروتين (جم)', pr), field('كارب (جم)', cb), field('دهون (جم)', fa)),
      h('button', {
        class: 'btn primary block', style: { marginTop: '14px' },
        onclick: () => {
          const b = num(basis.value);
          if (!name.value.trim() || !b) { setMsg('اكتب اسم المنتج والكمية اللي القيم لها.'); return; }
          const prod = { n: name.value.trim(), b, u: unit.value, k: num(k.value), p: num(pr.value), c: num(cb.value), f: num(fa.value) };
          if (!prod.k) prod.k = prod.p * 4 + prod.c * 4 + prod.f * 9;
          mutate(() => { S.prods[c] = prod; });
          setMsg('تم حفظ المنتج ✅'); showUse(c, prod, false);
        },
      }, 'حفظ المنتج')));
  }

  // ---------- استخدام المنتج ----------
  function showUse(c, p, fromOff) {
    const defAmt = p.qty || p.b;
    const amt = h('input', { inputmode: 'decimal', value: String(defAmt) });
    const res = h('div', { style: { background: 'var(--bg)', borderRadius: '12px', padding: '12px', marginTop: '10px', lineHeight: '1.9' } });
    const calc = () => { const a = num(amt.value); const f = a / p.b; return { a, k: p.k * f, p: p.p * f, c: p.c * f, f: p.f * f }; };
    const upd = () => { const x = calc(); res.textContent = '⚡ ' + nf(x.k) + ' kcal  ·  بروتين ' + f1(x.p) + 'g  ·  كارب ' + f1(x.c) + 'g  ·  دهون ' + f1(x.f) + 'g'; };
    amt.oninput = upd; upd();
    out.replaceChildren(h('div', { class: 'card', style: { background: 'var(--bg)' } },
      h('div', { class: 'between' }, h('b', {}, p.n),
        h('button', { class: 'iconbtn sm', 'aria-label': 'تعديل', onclick: () => showForm(c, p) }, icon('edit', 16))),
      h('div', { class: 'hint ltr' }, 'لكل ' + p.b + ' ' + p.u + ': ' + nf(p.k) + ' kcal · P ' + f1(p.p) + ' · C ' + f1(p.c) + ' · F ' + f1(p.f)),
      fromOff ? h('div', { class: 'hint' }, 'البيانات من Open Food Facts (مصدر مجتمعي)، راجعها مع العلبة.') : null,
      field('كم أخذت؟ (' + p.u + ')', amt), res,
      h('button', {
        class: 'btn primary block', style: { marginTop: '12px' },
        onclick: () => {
          const x = calc(); if (!x.a) { setMsg('اكتب الكمية.'); return; }
          if (!S.prods[c]) mutate(() => { S.prods[c] = { n: p.n, b: p.b, u: p.u, k: p.k, p: p.p, c: p.c, f: p.f }; });
          addMeal(dkey(ui.sel), { name: p.n + ' (' + f1(x.a) + ' ' + p.u + ')', k: x.k, p: x.p, c: x.c, f: x.f });
          toast('تمت إضافة المنتج ✅'); sh.close();
        },
      }, '+ أضف للوجبات')));
  }

  sh.el.querySelector('.sh-body').replaceChildren(
    h('button', { class: 'btn primary block', onclick: scan }, icon('camera', 20), 'امسح الباركود'),
    video, photo, msg,
    field('أو اكتب الرقم', h('div', { class: 'inl' }, code, h('button', { class: 'btn', onclick: lookup }, 'بحث'))),
    out);
  code.addEventListener('keydown', (e) => { if (e.key === 'Enter') lookup(); });
}
