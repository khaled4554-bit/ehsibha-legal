// الاشتراك والتجربة المجانية.
// - التجربة: 3 أيام من أول تشغيل، محفوظة بشكل منفصل عن بيانات المستخدم.
// - بعدها: لازم اشتراك فعّال (RevenueCat entitlement) وإلا تظهر شاشة الاشتراك.
// - المالك: امنح نفسك entitlement من لوحة RevenueCat (انظر docs/SUBSCRIPTIONS.md)، بدون أي باب خلفي في الكود.
import { CONFIG } from './config.js';
import { Prefs, plugin, isNative } from './native.js';

const TK = 'ehsibha_trial_v1';
const DK = 'ehsibha_dev_v1';
const DAY = 86400000;
let trial = null;
let rcActive = false;
const subs = new Set();
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
const emit = () => subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } });

const readLS = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const writeLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
function persist() { writeLS(TK, trial); Prefs.set(TK, JSON.stringify(trial)); }

export function devGet() {
  if (!CONFIG.DEV_TOOLS) return { offsetDays: 0, sub: false };
  return { offsetDays: 0, sub: false, ...(readLS(DK) || {}) };
}
export function devSet(patch) {
  if (!CONFIG.DEV_TOOLS) return;
  writeLS(DK, { ...devGet(), ...patch });
  emit();
}
export function devResetTrial() {
  if (!CONFIG.DEV_TOOLS) return;
  const now = Date.now();
  trial = { start: now, seen: now };
  persist(); writeLS(DK, { offsetDays: 0, sub: false }); emit();
}

export async function init() {
  trial = readLS(TK);
  if (!trial) {
    const p = await Prefs.get(TK);
    if (p) { try { trial = JSON.parse(p); } catch (e) { trial = null; } }
  }
  const now = Date.now();
  if (!trial || typeof trial.start !== 'number') trial = { start: now, seen: now };
  persist();
  if (isNative()) await initRC();
}

// الوقت الحالي، مع حماية بسيطة من إرجاع ساعة الجهاز للخلف
export function nowMs() {
  const t = Date.now() + devGet().offsetDays * DAY;
  if (t > trial.seen + 60000) { trial.seen = t; persist(); }
  return Math.max(t, trial.seen);
}

export function status() {
  if (rcActive || devGet().sub) return { state: 'active' };
  const left = trial.start + CONFIG.TRIAL_DAYS * DAY - nowMs();
  if (left > 0) return { state: 'trial', daysLeft: Math.max(1, Math.ceil(left / DAY)), msLeft: left };
  return { state: 'expired' };
}

// ---- RevenueCat (يعمل داخل تطبيق iOS فقط) ----
async function initRC() {
  const P = plugin('Purchases');
  if (!P || !CONFIG.RC_IOS_KEY) return;
  try { await P.configure({ apiKey: CONFIG.RC_IOS_KEY }); await refresh(); } catch (e) { console.warn('RC init', e); }
}
export async function refresh() {
  const P = plugin('Purchases');
  if (!P || !CONFIG.RC_IOS_KEY) return;
  try {
    const r = await P.getCustomerInfo();
    const info = r && (r.customerInfo || r);
    rcActive = !!(info && info.entitlements && info.entitlements.active && info.entitlements.active[CONFIG.ENTITLEMENT]);
  } catch (e) { /* ignore */ }
  emit();
}

const FALLBACK = () => [
  { id: 'yearly', label: 'سنوي', price: CONFIG.PLANS.yearly.sar + ' ر.س', per: 'سنة', sub: '≈ ' + (CONFIG.PLANS.yearly.sar / 12).toFixed(1) + ' ر.س شهرياً', best: true },
  { id: 'monthly', label: 'شهري', price: CONFIG.PLANS.monthly.sar + ' ر.س', per: 'شهر', sub: 'يتجدد كل شهر', best: false },
];
let pkgs = {};
export async function loadPlans() {
  const P = plugin('Purchases');
  if (!P || !CONFIG.RC_IOS_KEY) return FALLBACK();
  try {
    const r = await P.getOfferings();
    const cur = r && r.current;
    const list = (cur && cur.availablePackages) || [];
    const out = [];
    for (const p of list) {
      const t = String(p.packageType || p.identifier || '').toLowerCase();
      const id = t.includes('annual') || t.includes('year') ? 'yearly' : t.includes('month') ? 'monthly' : null;
      if (!id) continue;
      pkgs[id] = p;
      const price = (p.product && (p.product.priceString || p.product.price_string)) || '';
      out.push({ id, label: id === 'yearly' ? 'سنوي' : 'شهري', price, per: id === 'yearly' ? 'سنة' : 'شهر', sub: id === 'yearly' ? 'وفّر أكثر من الشهري' : 'يتجدد كل شهر', best: id === 'yearly' });
    }
    out.sort((a) => (a.id === 'yearly' ? -1 : 1));
    return out.length ? out : FALLBACK();
  } catch (e) { return FALLBACK(); }
}

export async function purchase(planId) {
  if (CONFIG.DEV_TOOLS) { devSet({ sub: true }); return { ok: true, simulated: true }; }
  const P = plugin('Purchases');
  if (!P || !CONFIG.RC_IOS_KEY) return { ok: false, msg: 'الشراء غير مُعدّ بعد في هذه النسخة.' };
  try {
    if (!pkgs[planId]) await loadPlans();
    if (!pkgs[planId]) return { ok: false, msg: 'ما قدرت أحمّل الباقة، تأكد من الاتصال وحاول مرة ثانية.' };
    const r = await P.purchasePackage({ aPackage: pkgs[planId] });
    const info = r && (r.customerInfo || r);
    rcActive = !!(info && info.entitlements && info.entitlements.active && info.entitlements.active[CONFIG.ENTITLEMENT]);
    emit();
    return rcActive ? { ok: true } : { ok: false, msg: 'تمت العملية لكن الاشتراك ما تفعّل بعد، جرّب "استعادة المشتريات".' };
  } catch (e) {
    if (e && (e.userCancelled || e.code === 'PURCHASE_CANCELLED' || /cancel/i.test(String(e.message || '')))) return { ok: false, cancelled: true };
    return { ok: false, msg: 'ما تمت عملية الشراء. حاول مرة ثانية.' };
  }
}

export async function restore() {
  if (CONFIG.DEV_TOOLS) return { ok: devGet().sub, msg: devGet().sub ? '' : 'ما فيه مشتريات سابقة (وضع الاختبار).' };
  const P = plugin('Purchases');
  if (!P || !CONFIG.RC_IOS_KEY) return { ok: false, msg: 'الاستعادة غير مُعدّة بعد في هذه النسخة.' };
  try {
    const r = await P.restorePurchases();
    const info = r && (r.customerInfo || r);
    rcActive = !!(info && info.entitlements && info.entitlements.active && info.entitlements.active[CONFIG.ENTITLEMENT]);
    emit();
    return rcActive ? { ok: true } : { ok: false, msg: 'ما لقيت اشتراك فعّال على حساب آبل هذا.' };
  } catch (e) { return { ok: false, msg: 'ما قدرت أستعيد المشتريات. حاول مرة ثانية.' }; }
}

// كود خصم / عرض (يفتح شاشة آبل لإدخال الكود داخل تطبيق iOS)
export async function redeemCode() {
  const P = plugin('Purchases');
  if (!P || !CONFIG.RC_IOS_KEY || !P.presentCodeRedemptionSheet) return { ok: false, msg: 'إدخال الكود متاح داخل تطبيق iOS فقط.' };
  try { await P.presentCodeRedemptionSheet(); setTimeout(refresh, 4000); return { ok: true }; } catch (e) { return { ok: false, msg: 'ما انفتحت شاشة الكود.' }; }
}
