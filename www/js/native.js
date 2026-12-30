// جسر بسيط لإضافات Capacitor. كل شي هنا يشتغل بدون أخطاء على الويب (يرجع قيم فاضية).
export const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

const cache = {};
export function plugin(name) {
  if (!isNative()) return null;
  if (cache[name]) return cache[name];
  try { cache[name] = window.Capacitor.registerPlugin(name); } catch (e) { cache[name] = null; }
  return cache[name];
}

export const Prefs = {
  async get(key) {
    const P = plugin('Preferences');
    if (!P) return null;
    try { const r = await P.get({ key }); return r && r.value != null ? r.value : null; } catch (e) { return null; }
  },
  async set(key, value) {
    const P = plugin('Preferences');
    if (!P) return;
    try { await P.set({ key, value }); } catch (e) { /* ignore */ }
  },
};

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fallback */ }
  try {
    const t = document.createElement('textarea');
    t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove(); return ok;
  } catch (e) { return false; }
}

// مشاركة نص: على iOS تفتح قائمة المشاركة (حفظ في الملفات، ملاحظات...)، وعلى الويب تنسخ.
export async function shareText(text, title) {
  const S = plugin('Share');
  if (S) { try { await S.share({ title, text, dialogTitle: title }); return 'shared'; } catch (e) { return 'cancel'; } }
  if (navigator.share) { try { await navigator.share({ title, text }); return 'shared'; } catch (e) { /* fallthrough */ } }
  return (await copyText(text)) ? 'copied' : 'failed';
}

export function openUrl(url) {
  const B = plugin('Browser');
  if (B) { B.open({ url }).catch(() => {}); return; }
  window.open(url, '_blank', 'noopener');
}
