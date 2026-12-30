// تبويب "حسابي": الملف الشخصي، الدخول والخروج، الاشتراك، حذف الحساب وحذف البيانات
import { h } from '../util.js';
import { S, resetData } from '../store.js';
import { ui, toast, confirmSheet, setTheme } from '../ui.js';
import * as Ent from '../ent.js';
import * as Acc from '../account.js';
import { showPaywall } from '../paywall.js';
import { openAccount, avatarEl } from './account.js';
import { openSettings } from './settings.js';
import { openFeedback } from '../feedback.js';

const btn = (e, t, s, onclick, bad) => h('button', { class: 'me-btn' + (bad ? ' bad' : ''), onclick }, h('span', { class: 'e' }, e), h('span', { class: 'grow' }, t, s ? h('span', { class: 's' }, s) : null));

export function me() {
  const u = Acc.user(); const st = Ent.status();
  const stText = st.state === 'active' ? 'مشترك' : st.state === 'trial' ? 'تجربة مجانية · باقي ' + st.daysLeft + ' يوم' : 'منتهية';
  const root = h('div', { class: 'screen' });
  root.append(h('div', { class: 'card hero' }, avatarEl(S.profile, 'lg'),
    h('div', { class: 'grow' }, h('div', { class: 't1' }, S.profile.name || 'اسمك'), h('div', { class: 'mute small ltr' }, u ? (u.email || 'مسجّل دخول') : 'بدون حساب (بياناتك على جهازك)'))));
  root.append(btn('✏️', 'تعديل ملفي', 'الاسم والأفاتار والصورة', openAccount));
  if (Acc.enabled()) {
    root.append(u
      ? btn('🚪', 'تسجيل الخروج', '', async () => { await Acc.signOut(); toast('تم تسجيل الخروج'); })
      : btn('🔐', 'تسجيل الدخول / إنشاء حساب', 'بآبل أو بالإيميل', openAccount));
  }
  root.append(btn('⭐', 'الاشتراك', stText, () => (st.state === 'active' ? toast('اشتراكك فعّال') : showPaywall({ locked: false }))));
  root.append(btn('⚙️', 'الإعدادات', 'المظهر، الأهداف، النسخ الاحتياطي', openSettings));
  root.append(btn('💬', 'أرسل ملاحظة', 'خلل أو فكرة', openFeedback));
  root.append(btn('🧹', 'حذف كل بياناتي من الجهاز', 'وجبات وتمارين وأوزان وجداول', () => confirmSheet('حذف كل البيانات', 'تتحذف كل وجباتك وتمارينك وأوزانك وجداولك ووصفاتك من جهازك نهائياً. حسابك ما يتأثر.', 'احذف كل شيء', () => { resetData(); setTheme(); ui.tab = 'today'; toast('تم حذف البيانات'); }), true));
  if (Acc.enabled() && u) {
    root.append(btn('🗑️', 'حذف الحساب', 'يحذف حسابك وكل ما نشرته نهائياً', () => confirmSheet('حذف الحساب نهائياً', 'يتحذف حسابك وكل جداولك ووصفاتك المنشورة من السيرفر ولا يمكن التراجع.', 'احذف حسابي', async () => { const r = await Acc.deleteAccount(); toast(r.ok ? 'تم حذف حسابك' : r.msg); }), true));
  }
  return root;
}
