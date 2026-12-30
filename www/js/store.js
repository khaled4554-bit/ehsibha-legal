import { uid } from './util.js';
import { Prefs } from './native.js';

const KEY = 'ehsibha_state_v2';
export let S = null;

const subs = new Set();
export const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
const emit = () => subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } });

export function defaults() {
  return {
    v: 2,
    goals: { k: 2000, p: 150, c: 220, f: 65, w: 3500 },
    body: { h: 0, g: 0 },
    days: {},        // 'YYYY-MM-DD' -> [{id,name,k,p,c,f}]
    water: {},       // 'YYYY-MM-DD' -> [ml,...]
    weights: {},     // 'YYYY-MM-DD' -> kg
    prods: {},       // barcode -> {n,b,u,k,p,c,f}
    saved: [],       // وجبات محفوظة
    plan: [
      { id: uid(), name: 'أمامي', wd: [], ex: [] },
      { id: uid(), name: 'خلفي', wd: [], ex: [] },
    ],
    habits: [{ id: 'gym', name: 'النادي' }, { id: 'cre', name: 'الكرياتين' }],
    hlog: {},        // تم
    hno: {},         // ما تم
    profile: { name: '', emoji: '💪', bg: '#3ddc97', photo: '' },
    tables: [],      // جداول حرة {id,name,cols:[],rows:[[]]}
    recipes: [],     // وصفات
    settings: { theme: 'auto', emoji: true },
    meta: { onboarded: false },
  };
}

function normalize(o) {
  const d = defaults();
  o = o && typeof o === 'object' ? o : {};
  for (const k in d) if (o[k] === undefined) o[k] = d[k];
  o.goals = { ...d.goals, ...o.goals };
  o.body = { ...d.body, ...o.body };
  o.settings = { ...d.settings, ...o.settings };
  o.meta = { ...d.meta, ...o.meta };
  if (!Array.isArray(o.plan)) o.plan = d.plan;
  if (!Array.isArray(o.habits)) o.habits = d.habits;
  if (!Array.isArray(o.saved)) o.saved = [];
  o.profile = { ...d.profile, ...o.profile };
  if (!Array.isArray(o.tables)) o.tables = [];
  if (!Array.isArray(o.recipes)) o.recipes = [];
  o.v = 2;
  return o;
}

let t = null;
export function save() { clearTimeout(t); t = setTimeout(flush, 250); }
export function flush() {
  clearTimeout(t);
  if (!S) return;
  const j = JSON.stringify(S);
  try { localStorage.setItem(KEY, j); } catch (e) { /* ignore */ }
  Prefs.set(KEY, j);
}

export async function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { /* ignore */ }
  if (!raw) raw = await Prefs.get(KEY);
  let o = null;
  try { o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
  S = normalize(o);
  if (!o) flush();
}

export function mutate(fn) { fn(S); save(); emit(); }

export function exportBackup() {
  return JSON.stringify({ app: 'ehsibha', v: 2, at: new Date().toISOString(), data: S }, null, 1);
}

function fromLegacy(o) {
  // نسخة "خالد 77 / ميزان" القديمة
  const d = o.data || {};
  const cal = d.cal || {};
  const wk = d.wk || {};
  const n = defaults();
  if (cal.goals) n.goals = { ...n.goals, k: cal.goals.k || n.goals.k, p: cal.goals.p || n.goals.p, c: cal.goals.c || n.goals.c, f: cal.goals.f || n.goals.f };
  n.body = { h: (cal.body && cal.body.h) || 0, g: (cal.body && cal.body.g) || 0 };
  n.days = cal.days || {};
  n.weights = cal.weights || {};
  n.prods = cal.prods || {};
  n.saved = (cal.saved || []).map((m) => ({ ...m, id: m.id || uid() }));
  n.water = cal.wlog || {};
  if (Array.isArray(wk.days) && wk.days.length) {
    n.plan = wk.days.map((x) => ({
      id: x.id || uid(), name: x.name || 'يوم', wd: x.wd || [],
      ex: (x.ex || []).map((e) => ({
        id: uid(), name: e.name || '', sets: e.sets || '', reps: e.reps || '', w: e.w || '',
        goal: e.goal || '', done: !!e.done, log: e.log || [],
      })),
    }));
  }
  if (Array.isArray(wk.habits) && wk.habits.length) n.habits = wk.habits;
  n.hlog = wk.hlog || {};
  n.hno = wk.hno || {};
  return n;
}

export function importBackup(text) {
  let o;
  try { o = JSON.parse(String(text).trim()); } catch (e) { return { ok: false, msg: 'النص غير صحيح، تأكد إنك نسخته كامل.' }; }
  if (!o || typeof o !== 'object') return { ok: false, msg: 'ما لقيت بيانات في النص.' };
  let next;
  let kind;
  if ((o.app === 'ehsibha' || o.app === 'qiwam' || o.app === 'hazm') && o.data) { next = normalize(o.data); kind = 'نسخة احسبها'; }
  else if (o.app === 'khaled77' && o.data) { next = normalize(fromLegacy(o)); kind = 'نسخة التطبيق القديم'; }
  else return { ok: false, msg: 'هذا النص مو نسخة احتياطية من احسبها.' };
  const keepOnboard = S && S.meta && S.meta.onboarded;
  S = next;
  S.meta.onboarded = keepOnboard || S.meta.onboarded;
  flush(); emit();
  return { ok: true, msg: 'تم استيراد ' + kind + ' ✅' };
}

// حذف بيانات المستخدم فقط. التجربة المجانية محفوظة بشكل منفصل ولا تتأثر.
export function resetData() {
  S = normalize({});
  S.meta.onboarded = true;
  flush(); emit();
}
