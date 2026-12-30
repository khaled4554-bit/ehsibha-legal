import { h } from '../util.js';
import { CONFIG } from '../config.js';
import { S, mutate, exportBackup, importBackup, resetData } from '../store.js';
import { ui, icon, sheet, field, toast, confirmSheet, setTheme } from '../ui.js';
import * as Ent from '../ent.js';
import * as Acc from '../account.js';
import { showPaywall } from '../paywall.js';
import { openGoalsSheet } from '../goals.js';
import { shareText, copyText, openUrl } from '../native.js';
import { showLegal } from '../legal.js';
import { openAccount, avatarEl } from './account.js';
import { openFeedback } from '../feedback.js';

const row = (label, right, onclick) => h('button', { class: 'item', style: { width: '100%', textAlign: 'right' }, onclick },
  h('div', { class: 'grow t' }, label), right ? h('span', { class: 'mute small' }, right) : null, icon('chevL', 16));

function importSheet() {
  const ta = h('textarea', { rows: 6, placeholder: 'الصق نص النسخة الاحتياطية هنا (احسبها أو التطبيق القديم)' });
  const file = h('input', { type: 'file', accept: '.json,application/json,text/plain' });
  file.onchange = async () => { const f = file.files && file.files[0]; if (f) ta.value = await f.text(); };
  sheet({
    title: 'استيراد نسخة احتياطية',
    body: h('div', {}, ta, h('div', { class: 'hint' }, 'أو اختر ملف:'), file, h('div', { class: 'hint' }, 'الاستيراد يستبدل بياناتك الحالية.')),
    actions: [{ label: 'إلغاء' }, { label: 'استيراد', kind: 'primary', onClick: () => { const r = importBackup(ta.value); toast(r.msg); if (!r.ok) return false; setTheme(); } }],
  });
}

export function openSettings() {
  const st = Ent.status(); const u = Acc.user();
  const stText = st.state === 'active' ? 'مشترك ✅' : st.state === 'trial' ? 'تجربة مجانية · باقي ' + st.daysLeft + ' يوم' : 'منتهية';
  const theme = (v, t) => h('button', { class: S.settings.theme === v ? 'on' : '', onclick: () => { mutate(() => { S.settings.theme = v; }); setTheme(); } }, t);
  const sec = (t) => h('div', { class: 'sec-title' }, t);
  const body = h('div', {},
    sec('👤 الحساب'),
    h('button', { class: 'item', style: { width: '100%', textAlign: 'right' }, onclick: openAccount }, avatarEl(), h('div', { class: 'grow' }, h('div', { class: 't' }, S.profile.name || 'ملفي الشخصي'), h('div', { class: 's' }, u ? (u.email || 'مسجّل دخول') : 'الاسم والأفاتار')), icon('chevL', 16)),
    Acc.enabled() ? (u
      ? h('div', {},
        row('🚪 تسجيل الخروج', '', async () => { await Acc.signOut(); toast('تم تسجيل الخروج'); }),
        h('button', { class: 'item', style: { width: '100%', textAlign: 'right', color: 'var(--bad)' }, onclick: () => confirmSheet('حذف الحساب نهائياً', 'يتحذف حسابك وكل جداولك المنشورة من السيرفر ولا يمكن التراجع.', 'احذف حسابي', async () => { const r = await Acc.deleteAccount(); toast(r.ok ? 'تم حذف حسابك' : r.msg); }) }, h('div', { class: 'grow t' }, '🗑️ حذف الحساب'), icon('chevL', 16)))
      : row('🔐 تسجيل الدخول / إنشاء حساب', '', openAccount))
      : h('div', { class: 'hint' }, 'الحساب غير مفعّل في هذه النسخة.'),
    sec('⭐ الاشتراك'),
    h('div', { class: 'card', style: { marginTop: '8px' } }, h('div', { class: 'between' }, h('span', {}, stText),
      st.state === 'active' ? null : h('button', { class: 'btn primary sm', onclick: () => showPaywall({ locked: false }) }, 'اشترك')),
      h('div', { class: 'center', style: { marginTop: '8px' } }, h('button', { class: 'link', onclick: async () => { const r = await Ent.restore(); toast(r.ok ? 'تمت الاستعادة ✅' : (r.msg || 'ما لقيت اشتراك')); } }, 'استعادة المشتريات'))),
    sec('🎨 التطبيق'),
    h('div', { class: 'card', style: { marginTop: '8px' } }, h('div', { class: 'mute small', style: { marginBottom: '8px' } }, 'المظهر'), h('div', { class: 'seg' }, theme('auto', 'تلقائي'), theme('dark', 'داكن'), theme('light', 'فاتح'))),
    h('div', { class: 'card', style: { marginTop: '8px' } }, h('div', { class: 'mute small', style: { marginBottom: '8px' } }, 'الإيموجي'), h('div', { class: 'seg' }, h('button', { class: S.settings.emoji ? '' : 'on', onclick: () => { mutate(() => { S.settings.emoji = false; }); setTheme(); ui.render(); } }, 'بدون'), h('button', { class: S.settings.emoji ? 'on' : '', onclick: () => { mutate(() => { S.settings.emoji = true; }); setTheme(); ui.render(); } }, 'مع إيموجي'))),
    row('🎯 الأهداف اليومية والطول', '', openGoalsSheet),
    sec('💾 بياناتك'),
    row('📤 تصدير نسخة احتياطية', '', () => shareText(exportBackup(), 'نسخة بيانات احسبها')),
    row('📋 نسخ البيانات', '', async () => { await copyText(exportBackup()); toast('تم النسخ'); }),
    row('📥 استيراد نسخة احتياطية', '', importSheet),
    row('🔄 إعادة الأهداف للقيم الافتراضية', '', () => confirmSheet('إعادة الأهداف', 'ترجع أهدافك اليومية للقيم الافتراضية. وجباتك وتمارينك ما تتأثر.', 'إعادة', () => { mutate(() => { S.goals = { k: 2000, p: 150, c: 220, f: 65, w: 3500 }; S.body = { h: S.body.h, g: 0 }; }); toast('تمت الإعادة'); }, false)),
    h('button', { class: 'item', style: { width: '100%', textAlign: 'right', color: 'var(--bad)' }, onclick: () => confirmSheet('حذف كل البيانات', 'تتحذف كل وجباتك وتمارينك وأوزانك وجداولك ووصفاتك من جهازك نهائياً. حسابك ما يتأثر.', 'احذف كل شيء', () => { resetData(); setTheme(); ui.tab = 'today'; toast('تم حذف البيانات'); }) }, h('div', { class: 'grow t' }, '🧹 حذف كل بياناتي من الجهاز'), icon('chevL', 16)),
    sec('ℹ️ حول احسبها'),
    h('div', { class: 'card', style: { marginTop: '8px' } },
      h('div', { class: 'mute small', style: { lineHeight: '1.9' } }, 'احسبها ' + CONFIG.VERSION + '. بيانات المنتجات من ',
        h('button', { class: 'link', onclick: () => openUrl('https://world.openfoodfacts.org') }, 'Open Food Facts'), ' (رخصة ODbL). القيم تقديرية، والتطبيق مو بديل للاستشارة الطبية أو التغذوية.'),
      h('div', { class: 'gap8', style: { marginTop: '10px', flexWrap: 'wrap' } },
        h('button', { class: 'btn sm', onclick: () => showLegal('privacy') }, 'سياسة الخصوصية'),
        h('button', { class: 'btn sm', onclick: () => openUrl(CONFIG.TERMS_URL) }, 'شروط الاستخدام'),
        h('button', { class: 'btn sm', onclick: openFeedback }, 'أرسل ملاحظة'),
        h('button', { class: 'btn sm', onclick: () => openUrl('mailto:' + CONFIG.SUPPORT_EMAIL) }, 'تواصل معنا')),
      u ? h('button', { class: 'link small', style: { marginTop: '10px' }, onclick: async () => { await copyText(u.id); toast('تم نسخ معرّف الحساب'); } }, 'معرّف الحساب (للدعم): ' + String(u.id).slice(0, 8) + '…') : null));

  if (CONFIG.DEV_TOOLS) {
    const d = Ent.devGet();
    body.append(h('div', { class: 'devbox' }, h('b', {}, 'أدوات المطور (الويب فقط)'),
      h('div', { class: 'gap8', style: { flexWrap: 'wrap', marginTop: '8px' } },
        h('button', { class: 'btn sm', onclick: () => { Ent.devSet({ offsetDays: d.offsetDays + 1 }); toast('+1 يوم'); } }, '+1 يوم'),
        h('button', { class: 'btn sm', onclick: () => { Ent.devSet({ offsetDays: d.offsetDays + 4 }); toast('+4 أيام'); } }, '+4 أيام'),
        h('button', { class: 'btn sm', onclick: () => { Ent.devSet({ sub: !d.sub }); } }, d.sub ? 'إلغاء الاشتراك' : 'محاكاة اشتراك'),
        h('button', { class: 'btn sm', onclick: () => { Ent.devResetTrial(); } }, 'تصفير التجربة'))));
  }
  sheet({ title: 'الإعدادات', body });
}
