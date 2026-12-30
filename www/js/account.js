// الحساب (Supabase عبر REST). بدون إعداد SUPABASE_URL يبقى التطبيق محلياً بالكامل.
import { CONFIG } from './config.js';
import { Prefs, plugin } from './native.js';

const AK = 'ehsibha_auth_v1';
let sess = null;
const subs = new Set();
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
const emit = () => subs.forEach((f) => { try { f(); } catch (e) { /* ignore */ } });

export const enabled = () => !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
export const user = () => (sess && sess.user) || null;
export const signedIn = () => !!user();

async function store(s) {
  sess = s;
  const j = s ? JSON.stringify(s) : '';
  try { if (j) localStorage.setItem(AK, j); else localStorage.removeItem(AK); } catch (e) { /* ignore */ }
  await Prefs.set(AK, j);
  emit();
}

async function api(path, { method = 'GET', body, auth = true, headers = {} } = {}) {
  const h = { apikey: CONFIG.SUPABASE_ANON_KEY, 'Content-Type': 'application/json', ...headers };
  if (auth && sess) h.Authorization = 'Bearer ' + sess.access_token;
  else if (!String(CONFIG.SUPABASE_ANON_KEY).startsWith('sb_')) h.Authorization = 'Bearer ' + CONFIG.SUPABASE_ANON_KEY; // المفاتيح الجديدة sb_publishable ليست JWT
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(CONFIG.SUPABASE_URL + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal });
    const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { /* ignore */ }
    if (!r.ok) return { ok: false, status: r.status, err: (j && (j.msg || j.message || j.error_description)) || 'خطأ في الاتصال' };
    return { ok: true, data: j };
  } catch (e) { return { ok: false, err: 'تعذر الاتصال بالإنترنت' }; } finally { clearTimeout(t); }
}

export async function init() {
  if (!enabled()) return;
  let raw = null;
  try { raw = localStorage.getItem(AK); } catch (e) { /* ignore */ }
  if (!raw) raw = await Prefs.get(AK);
  try { sess = raw ? JSON.parse(raw) : null; } catch (e) { sess = null; }
  if (sess && sess.expires_at && sess.expires_at * 1000 < Date.now() + 60000) await refresh();
}

async function refresh() {
  if (!sess || !sess.refresh_token) return;
  const r = await api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, body: { refresh_token: sess.refresh_token } });
  if (r.ok && r.data && r.data.access_token) await store(r.data);
  else if (r.status === 400 || r.status === 401) await store(null);
}

// دخول بالإيميل وكلمة المرور (لا يحتاج خدمة إرسال بريد)
export async function emailSignIn(email, password) {
  const r = await api('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email: String(email).trim(), password: String(password) } });
  if (r.ok && r.data && r.data.access_token) { await store(r.data); return { ok: true }; }
  return { ok: false, msg: 'الإيميل أو كلمة المرور غير صحيحة' };
}
export async function emailSignUp(email, password) {
  if (String(password).length < 8) return { ok: false, msg: 'كلمة المرور 8 أحرف على الأقل' };
  const r = await api('/auth/v1/signup', { method: 'POST', auth: false, body: { email: String(email).trim(), password: String(password) } });
  if (!r.ok) return { ok: false, msg: /already|registered/i.test(String(r.err)) ? 'هذا الإيميل مسجّل، سجّل دخول' : (r.err || 'تعذّر إنشاء الحساب') };
  if (r.data && r.data.access_token) { await store(r.data); return { ok: true }; }
  return { ok: false, msg: 'أرسلنا رابط تأكيد لبريدك. أكّده ثم سجّل دخول.' };
}

// Sign in with Apple (داخل تطبيق iOS)
export async function appleSignIn() {
  const P = plugin('SignInWithApple');
  if (!P) return { ok: false, msg: 'الدخول بآبل متاح داخل تطبيق iOS فقط.' };
  try {
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16))).map((b) => b.toString(16).padStart(2, '0')).join('');
    const res = await P.authorize({ clientId: CONFIG.APPLE_CLIENT_ID, redirectURI: '', scopes: 'email name', state: 'x', nonce });
    const tok = res && res.response && res.response.identityToken;
    if (!tok) return { ok: false, msg: 'ما وصل رمز من آبل.' };
    const r = await api('/auth/v1/token?grant_type=id_token', { method: 'POST', auth: false, body: { provider: 'apple', id_token: tok, nonce } });
    if (r.ok && r.data && r.data.access_token) { await store(r.data); return { ok: true }; }
    return { ok: false, msg: r.err };
  } catch (e) { return { ok: false, cancelled: true }; }
}

export async function signOut() {
  if (sess) await api('/auth/v1/logout', { method: 'POST' });
  await store(null);
}

// حذف الحساب نهائياً من السيرفر (يحذف المستخدم وكل ما نشره)
export async function deleteAccount() {
  if (!sess) return { ok: false, msg: 'غير مسجل دخول' };
  const r = await api('/rest/v1/rpc/delete_my_account', { method: 'POST', body: {} });
  if (!r.ok) return { ok: false, msg: r.err || 'ما تم الحذف، حاول مرة ثانية' };
  await store(null);
  return { ok: true };
}

// ملف شخصي
export async function saveProfile(p) {
  if (!signedIn()) return { ok: true };
  const row = { id: user().id, display_name: p.name || null, avatar_emoji: p.emoji || null, avatar_bg: p.bg || null };
  const r = await api('/rest/v1/profiles?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: row });
  return r.ok ? { ok: true } : { ok: false, msg: r.err };
}

// مجتمع
export async function feed() {
  const r = await api('/rest/v1/shared_tables?select=id,owner,title,creator,video_url,cols,rows,created_at,profiles(display_name,avatar_emoji,avatar_bg)&is_public=eq.true&hidden=eq.false&order=created_at.desc&limit=40', { auth: signedIn() });
  return r.ok ? { ok: true, list: r.data || [] } : { ok: false, msg: r.err };
}
export async function publish(t) {
  if (!signedIn()) return { ok: false, msg: 'سجّل دخول أولاً' };
  const row = { owner: user().id, title: t.name.slice(0, 80), creator: (t.by || '').slice(0, 60) || null, video_url: t.video || null, cols: t.cols, rows: t.rows.slice(0, 200), is_public: true };
  const r = await api('/rest/v1/shared_tables', { method: 'POST', headers: { Prefer: 'return=representation' }, body: row });
  return r.ok ? { ok: true, id: r.data && r.data[0] && r.data[0].id } : { ok: false, msg: r.err };
}
export async function unpublish(id) {
  const r = await api('/rest/v1/shared_tables?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
  return r.ok ? { ok: true } : { ok: false, msg: r.err };
}
export async function report(id, reason) {
  const r = await api('/rest/v1/reports', { method: 'POST', body: { table_id: id, reporter: user().id, reason: reason || 'other' } });
  return r.ok ? { ok: true } : { ok: false, msg: r.err };
}
export async function block(uid) {
  const r = await api('/rest/v1/blocks', { method: 'POST', body: { blocker: user().id, blocked: uid } });
  return r.ok ? { ok: true } : { ok: false, msg: r.err };
}
export async function myBlocks() {
  if (!signedIn()) return [];
  const r = await api('/rest/v1/blocks?select=blocked&blocker=eq.' + user().id);
  return r.ok ? (r.data || []).map((x) => x.blocked) : [];
}

// وصفات المجتمع
export async function feedRecipes(sort) {
  const r = await api('/rest/v1/shared_recipes?select=*,profiles(display_name,avatar_emoji,avatar_bg)&hidden=eq.false&order=' + (sort === 'saves' ? 'saves.desc,created_at.desc' : 'created_at.desc') + '&limit=40', { auth: signedIn() });
  return r.ok ? { ok: true, list: r.data || [] } : { ok: false, msg: r.err };
}
export async function publishRecipe(x) {
  if (!signedIn()) return { ok: false, msg: 'سجّل دخول أولاً' };
  const row = { owner: user().id, name: x.name.slice(0, 80), creator: null, video_url: x.video || null, time_min: x.time || null, servings: x.servings || 1, k: x.k, p: x.p, c: x.c, f: x.f, ing: (x.ing || []).slice(0, 60), steps: (x.steps || []).slice(0, 60), category: x.cat || null };
  const r = await api('/rest/v1/shared_recipes', { method: 'POST', headers: { Prefer: 'return=representation' }, body: row });
  return r.ok ? { ok: true, id: r.data && r.data[0] && r.data[0].id } : { ok: false, msg: r.err };
}
export async function unpublishRecipe(id) {
  const r = await api('/rest/v1/shared_recipes?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
  return r.ok ? { ok: true } : { ok: false, msg: r.err };
}
export async function reportRecipe(id, reason) {
  const r = await api('/rest/v1/recipe_reports', { method: 'POST', body: { recipe_id: id, reporter: user().id, reason: reason || 'other' } });
  return r.ok ? { ok: true } : { ok: false, msg: r.err };
}

export async function bumpRecipeSave(id) {
  if (!enabled() || !id) return { ok: false };
  const r = await api('/rest/v1/rpc/bump_recipe_saves', { method: 'POST', body: { rid: id } });
  return r.ok ? { ok: true } : { ok: false, msg: r.err };
}

// ملاحظات المستخدمين
export async function sendFeedback(kind, text) {
  if (!signedIn()) return { ok: false, needLogin: true };
  const r = await api('/rest/v1/feedback', { method: 'POST', body: { owner: user().id, kind, body: String(text).slice(0, 1000) } });
  return r.ok ? { ok: true } : { ok: false, msg: r.err };
}

// مجتمع التمارين والوجبات
export async function feedItems(kind, sort) {
  const r = await api('/rest/v1/shared_items?select=*,profiles(display_name,avatar_emoji,avatar_bg)&kind=eq.' + kind + '&hidden=eq.false&order=' + (sort === 'saves' ? 'saves.desc,created_at.desc' : 'created_at.desc') + '&limit=40', { auth: signedIn() });
  return r.ok ? { ok: true, list: r.data || [] } : { ok: false, msg: r.err };
}
export async function publishItem(kind, title, payload) {
  if (!signedIn()) return { ok: false, msg: 'سجّل دخول أولاً' };
  const r = await api('/rest/v1/shared_items', { method: 'POST', headers: { Prefer: 'return=representation' }, body: { owner: user().id, kind, title: String(title).slice(0, 80), payload } });
  return r.ok ? { ok: true, id: r.data && r.data[0] && r.data[0].id } : { ok: false, msg: r.err };
}
export async function reportItem(id, reason) {
  const r = await api('/rest/v1/item_reports', { method: 'POST', body: { item_id: id, reporter: user().id, reason: reason || 'other' } });
  return r.ok ? { ok: true } : { ok: false, msg: r.err };
}
export async function bumpItemSave(id) {
  if (!enabled() || !signedIn()) return { ok: false };
  const r = await api('/rest/v1/rpc/bump_item_saves', { method: 'POST', body: { rid: id } });
  return r.ok ? { ok: true } : { ok: false };
}
