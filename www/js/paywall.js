import { h } from './util.js';
import { CONFIG } from './config.js';
import { icon } from './ui.js';
import * as Ent from './ent.js';
import { exportBackup } from './store.js';
import { shareText, openUrl } from './native.js';
import { showLegal } from './legal.js';
import * as Acc from './account.js';
import { confirmSheet, toast } from './ui.js';

let el = null;
let lockedNow = false;

export const paywallOpen = () => !!el;

export function hidePaywall() { if (el) { el.remove(); el = null; lockedNow = false; } }

export async function showPaywall({ locked = false } = {}) {
  if (el && lockedNow) return;          // الشاشة المقفلة ما تنستبدل
  hidePaywall();
  lockedNow = locked;
  let plans = await Ent.loadPlans();
  let sel = 'yearly';
  const err = h('div', { class: 'err' });
  const cta = h('button', { class: 'btn primary block', style: { marginTop: '16px', padding: '15px' } }, 'اشترك الآن');
  const plansBox = h('div');

  const drawPlans = () => {
    plansBox.replaceChildren(...plans.map((p) =>
      h('button', { class: 'plan' + (sel === p.id ? ' on' : ''), onclick: () => { sel = p.id; drawPlans(); } },
        h('span', { class: 'r' }),
        h('span', { class: 'grow' }, h('b', {}, p.label), ' ', p.best ? h('span', { class: 'tg' }, 'وفّر ' + Math.round((1 - CONFIG.PLANS.yearly.sar / (CONFIG.PLANS.monthly.sar * 12)) * 100) + '%') : null,
          h('div', { class: 'mute small' }, p.sub)),
        h('span', { class: 'pr' }, p.price, h('small', { class: 'mute', style: { fontSize: '12px', fontWeight: 400 } }, ' / ' + p.per)))));
  };
  drawPlans();

  cta.onclick = async () => {
    err.textContent = ''; cta.disabled = true; cta.textContent = '...';
    const r = await Ent.purchase(sel);
    cta.disabled = false; cta.textContent = 'اشترك الآن';
    if (r.ok) { hidePaywall(); }
    else if (!r.cancelled) err.textContent = r.msg || 'ما تمت العملية.';
  };

  const restore = h('button', { class: 'link' }, 'استعادة المشتريات');
  const code = h('button', { class: 'link', onclick: async () => { err.textContent = ''; const r = await Ent.redeemCode(); if (!r.ok) err.textContent = r.msg || ''; } }, 'عندك كود خصم؟');
  restore.onclick = async () => {
    err.textContent = '';
    const r = await Ent.restore();
    if (r.ok) hidePaywall(); else err.textContent = r.msg || '';
  };

  const feat = (e, t) => h('li', {}, h('span', { style: { fontSize: '20px' } }, e), h('span', {}, t));
  const kids = [
    h('div', { class: 'logo', style: { background: 'linear-gradient(135deg,var(--accent),var(--kcal))', color: 'var(--on)', fontSize: '34px' } }, '⚡'),
    h('h2', {}, locked ? 'انتهت تجربتك المجانية' : 'اشترك في احسبها'),
    h('div', { class: 'sub' }, locked ? 'اشترك لتكمل استخدام التطبيق. بياناتك محفوظة وما راحت.' : 'كل المميزات بدون حدود'),
    h('ul', {}, feat('⚡', 'تتبع السعرات والبروتين والكارب والدهون'), feat('🏋️', 'جدول تمارين وسجل أداء وأرقام قياسية'),
      feat('📷', 'قراءة الباركود وحساب أي منتج'), feat('⚖️', 'الوزن والماء والعادات اليومية ومؤقت الراحة')),
    plansBox, cta, err, h('div', { class: 'center small mute', style: { marginTop: '8px' } }, 'تقدر تلغي في أي وقت من إعدادات آبل'),
    h('div', { class: 'center gap8', style: { justifyContent: 'center' } }, restore, h('span', { class: 'mute' }, '·'), code),
    h('div', { class: 'fine' },
      'الاشتراك يتجدد تلقائياً بنفس السعر ما لم يُلغَ قبل نهاية الفترة الحالية بـ 24 ساعة على الأقل. يُحاسَب حساب آبل عند تأكيد الشراء، وتقدر تدير اشتراكك أو تلغيه في أي وقت من إعدادات حسابك في App Store.'),
    h('div', { class: 'center small', style: { marginTop: '8px' } },
      h('button', { class: 'link', onclick: () => openUrl(CONFIG.TERMS_URL) }, 'شروط الاستخدام'), ' · ',
      h('button', { class: 'link', onclick: () => showLegal('privacy') }, 'سياسة الخصوصية')),
  ];
  if (locked) {
    kids.push(h('div', { class: 'center', style: { marginTop: '8px' } },
      h('button', { class: 'btn sm', onclick: async () => { await shareText(exportBackup(), 'نسخة بياناتي من احسبها'); } }, 'تصدير بياناتي')));
  } else {
    kids.push(h('div', { class: 'center', style: { marginTop: '8px' } }, h('button', { class: 'btn sm', onclick: hidePaywall }, 'لاحقاً')));
  }
  if (locked && Acc.signedIn()) {
    kids.push(h('div', { class: 'center', style: { marginTop: '6px' } }, h('button', { class: 'link', onclick: () => confirmSheet('حذف الحساب نهائياً', 'يتحذف حسابك وكل ما نشرته من السيرفر.', 'احذف حسابي', async () => { const r = await Acc.deleteAccount(); toast(r.ok ? 'تم حذف حسابك' : r.msg); }) }, 'حذف حسابي')));
  }
  if (CONFIG.DEV_TOOLS) {
    kids.push(h('div', { class: 'devbox small mute' }, 'وضع الاختبار (يظهر في نسخة الويب فقط): زر "اشترك الآن" يحاكي شراءً ناجحاً بدون دفع.'));
  }
  el = h('div', { class: 'pw', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'in' }, kids));
  document.body.append(el);
}
