import { h } from '../util.js';
import { CONFIG } from '../config.js';
import { S, mutate, resetData } from '../store.js';
import { icon, sheet, field, toast, confirmSheet, setTheme } from '../ui.js';
import * as Acc from '../account.js';

export const EMOJIS = ['💪', '🏋️', '🔥', '🦁', '🐺', '🦅', '⚡', '🚀', '🥇', '🎯', '🥑', '🍗', '🥚', '🥤', '🏃', '🧠'];
export const COLORS = ['#3ddc97', '#6cb2ff', '#ffc857', '#ff8a5b', '#ff7d7d', '#b794f6', '#f472b6', '#94a3b8'];

export function avatarEl(p = S.profile, cls = '') {
  const a = h('span', { class: 'avatar ' + cls, style: { background: p.bg || 'var(--chip)' }, 'aria-hidden': 'true' });
  if (p.photo) a.append(h('img', { src: p.photo, alt: '' })); else a.textContent = p.emoji || '💪';
  return a;
}

// تصغير الصورة إلى 192px وتحويلها لـ data URL صغير
async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const s = 192; const c = document.createElement('canvas'); c.width = s; c.height = s;
  const m = Math.min(bmp.width, bmp.height);
  c.getContext('2d').drawImage(bmp, (bmp.width - m) / 2, (bmp.height - m) / 2, m, m, 0, 0, s, s);
  return c.toDataURL('image/jpeg', 0.8);
}

function profileSheet() {
  const p = { ...S.profile };
  const name = h('input', { value: p.name, placeholder: 'اسمك', maxlength: 40 });
  const prev = h('div', { class: 'center' });
  const draw = () => prev.replaceChildren(avatarEl(p, 'lg'));
  const em = h('div', { class: 'avpick' }); const sw = h('div', { class: 'swatches' });
  const drawPick = () => {
    em.replaceChildren(...EMOJIS.map((e) => h('button', { class: p.emoji === e && !p.photo ? 'on' : '', onclick: () => { p.emoji = e; p.photo = ''; draw(); drawPick(); } }, e)));
    sw.replaceChildren(...COLORS.map((c) => h('button', { class: p.bg === c ? 'on' : '', style: { background: c }, 'aria-label': c, onclick: () => { p.bg = c; draw(); drawPick(); } })));
  };
  const file = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
  file.onchange = async () => { const f = file.files && file.files[0]; if (!f) return; try { p.photo = await shrink(f); draw(); drawPick(); } catch (e) { toast('تعذر قراءة الصورة'); } };
  draw(); drawPick();
  sheet({
    title: 'ملفي الشخصي',
    body: h('div', {}, prev, field('الاسم', name),
      h('div', { class: 'hint' }, 'اختر أفاتار:'), em, sw,
      file, h('button', { class: 'btn sm', onclick: () => file.click() }, icon('camera', 16), ' صورتي من الألبوم'),
      p.photo ? h('button', { class: 'btn sm', style: { marginInlineStart: '8px' }, onclick: () => { p.photo = ''; draw(); drawPick(); } }, 'إزالة الصورة') : null),
    actions: [{ label: 'إلغاء' }, {
      label: 'حفظ', kind: 'primary',
      onClick: async () => { mutate(() => { S.profile = { ...S.profile, ...p, name: name.value.trim() }; }); await Acc.saveProfile(S.profile); toast('تم حفظ ملفك ✅'); },
    }],
  });
}

function loginSheet() {
  const email = h('input', { type: 'email', dir: 'ltr', placeholder: 'you@example.com', autocomplete: 'email' });
  const code = h('input', { inputmode: 'numeric', dir: 'ltr', placeholder: 'الرمز المكوّن من 6 أرقام', style: { display: 'none' } });
  const msg = h('div', { class: 'err' });
  const go = h('button', { class: 'btn primary block' }, 'أرسل لي الرمز');
  let step = 1; let sh;
  go.onclick = async () => {
    msg.textContent = ''; go.disabled = true;
    if (step === 1) {
      const r = await Acc.emailStart(email.value);
      if (r.ok) { step = 2; code.style.display = ''; go.textContent = 'تأكيد'; msg.textContent = 'أرسلنا رمزاً إلى بريدك.'; } else msg.textContent = r.msg;
    } else {
      const r = await Acc.emailVerify(email.value, code.value);
      if (r.ok) { sh.close(); toast('تم تسجيل الدخول ✅'); await Acc.saveProfile(S.profile); } else msg.textContent = r.msg;
    }
    go.disabled = false;
  };
  const apple = h('button', { class: 'btn block', style: { background: '#000', color: '#fff', marginBottom: '12px' }, onclick: async () => { const r = await Acc.appleSignIn(); if (r.ok) { sh.close(); toast('تم تسجيل الدخول ✅'); await Acc.saveProfile(S.profile); } else if (!r.cancelled) msg.textContent = r.msg; } }, ' الدخول بحساب آبل');
  sh = sheet({
    title: 'تسجيل الدخول',
    body: h('div', {}, h('div', { class: 'hint', style: { marginTop: 0 } }, 'الحساب اختياري: التطبيق يشتغل كامل بدونه. تحتاجه فقط لنشر الجداول ومشاركتها.'),
      apple, field('أو بالبريد (بدون كلمة مرور)', email), code, go, msg),
  });
}

export function openAccount() {
  const u = Acc.user();
  const body = h('div', {},
    h('div', { class: 'card', style: { marginTop: 0 } },
      h('div', { class: 'gap8' }, avatarEl(S.profile, 'lg'),
        h('div', { class: 'grow' }, h('b', {}, S.profile.name || 'بدون اسم'), h('div', { class: 'mute small' }, u ? (u.email || 'مسجّل دخول') : 'لم تسجّل دخول')),
        h('button', { class: 'btn sm', onclick: profileSheet }, icon('edit', 16), ' تعديل'))));
  if (!Acc.enabled()) {
    body.append(h('div', { class: 'hint' }, 'ميزة الحساب والمجتمع غير مفعّلة في هذه النسخة بعد.'));
  } else if (!u) {
    body.append(h('button', { class: 'btn primary block', onclick: loginSheet }, 'تسجيل الدخول / إنشاء حساب'));
  } else {
    body.append(
      h('button', { class: 'btn block', onclick: async () => { await Acc.signOut(); toast('تم تسجيل الخروج'); } }, 'تسجيل الخروج'),
      h('button', { class: 'btn block danger', style: { marginTop: '10px' }, onclick: () => confirmSheet('حذف الحساب نهائياً', 'يتحذف حسابك وكل الجداول اللي نشرتها من السيرفر ولا يمكن التراجع. بيانات جهازك تبقى لين تحذفها من الإعدادات.', 'احذف حسابي', async () => { const r = await Acc.deleteAccount(); toast(r.ok ? 'تم حذف حسابك' : r.msg); }) }, icon('trash', 16), ' حذف حسابي'));
  }
  sheet({ title: 'حسابي', body });
}
export { resetData, setTheme, CONFIG };

// اختيار الظهور: خاص أو المجتمع. ترجع { el, get() }
export function visibilityPicker(initial = false, what = 'العنصر') {
  let pub = !!initial;
  const note = h('div', { class: 'hint' });
  const b1 = h('button', { type: 'button' }, '🔒 خاص'); const b2 = h('button', { type: 'button' }, '🌍 المجتمع');
  const draw = () => {
    b1.className = pub ? '' : 'on'; b2.className = pub ? 'on' : '';
    note.textContent = pub ? (Acc.signedIn() ? 'يظهر ' + what + ' للجميع باسمك وأفاتارك، وتقدر ترجعه خاص أي وقت.' : 'النشر للمجتمع يحتاج تسجيل دخول. سجّل من "حسابي" أولاً.') : 'يبقى ' + what + ' على جهازك وما يشوفه أحد.';
  };
  b1.onclick = () => { pub = false; draw(); }; b2.onclick = () => { pub = true; draw(); };
  draw();
  return { el: h('div', { class: 'field' }, h('label', {}, 'من يشوفه؟'), h('div', { class: 'seg' }, b1, b2), note), get: () => pub };
}
