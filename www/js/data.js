import { S, mutate } from './store.js';
import { uid, dkey, addDays, todayD, parseKey, MI } from './util.js';
import { celebrate } from './ui.js';

export const mealsOf = (k) => S.days[k] || [];

export function totals(list) {
  const t = { k: 0, p: 0, c: 0, f: 0 };
  for (const m of list) { t.k += m.k || 0; t.p += m.p || 0; t.c += m.c || 0; t.f += m.f || 0; }
  return t;
}

export function addMeal(k, m) {
  const meal = { id: uid(), name: m.name || 'وجبة', k: +m.k || 0, p: +m.p || 0, c: +m.c || 0, f: +m.f || 0 };
  const before = totals(mealsOf(k)).p;
  mutate(() => { (S.days[k] = S.days[k] || []).push(meal); });
  if (before < S.goals.p && before + meal.p >= S.goals.p) celebrate(MI.p, 'وصلت هدف البروتين اليوم 🎉');
  return meal;
}
export function updateMeal(k, id, m) {
  mutate(() => {
    const x = (S.days[k] || []).find((q) => q.id === id);
    if (x) Object.assign(x, { name: m.name || x.name, k: +m.k || 0, p: +m.p || 0, c: +m.c || 0, f: +m.f || 0 });
  });
}
export function removeMeal(k, id) {
  let idx = -1; let meal = null;
  mutate(() => {
    const a = S.days[k] || [];
    idx = a.findIndex((q) => q.id === id);
    if (idx > -1) { meal = a.splice(idx, 1)[0]; if (!a.length) delete S.days[k]; }
  });
  return () => mutate(() => { if (!meal) return; const a = (S.days[k] = S.days[k] || []); a.splice(Math.min(idx, a.length), 0, meal); });
}
export function copyDay(fromK, toK) {
  const src = mealsOf(fromK);
  if (!src.length) return 0;
  mutate(() => { (S.days[toK] = S.days[toK] || []).push(...src.map((m) => ({ ...m, id: uid() }))); });
  return src.length;
}

export function recents(limit = 6) {
  const cnt = {};
  for (const k in S.days) for (const m of S.days[k]) {
    const key = [m.name, Math.round(m.k), Math.round(m.p), Math.round(m.c), Math.round(m.f)].join('|');
    cnt[key] = cnt[key] || { m, n: 0 }; cnt[key].n++;
  }
  const savedKeys = new Set(S.saved.map((m) => m.name + '|' + Math.round(m.k)));
  return Object.values(cnt)
    .filter((x) => !savedKeys.has(x.m.name + '|' + Math.round(x.m.k)))
    .sort((a, b) => b.n - a.n).slice(0, limit).map((x) => x.m);
}

// الماء
export const waterOf = (k) => (S.water[k] || []).reduce((a, b) => a + b, 0);
export function addWater(k, ml) {
  const before = waterOf(k);
  mutate(() => { (S.water[k] = S.water[k] || []).push(ml); });
  if (before < S.goals.w && before + ml >= S.goals.w) celebrate(MI.w, 'وصلت هدف الماء اليوم 🎉');
}
export function setWaterList(k, list) { mutate(() => { const a = list.filter((x) => x > 0); if (a.length) S.water[k] = a; else delete S.water[k]; }); }
export function undoWater(k) { mutate(() => { const a = S.water[k]; if (a && a.length) a.pop(); }); }

// الوزن
export function weightList() {
  return Object.keys(S.weights).sort().map((k) => ({ k, w: S.weights[k] }));
}
export const lastWeight = () => { const l = weightList(); return l.length ? l[l.length - 1].w : 0; };
export function setWeight(k, w) { mutate(() => { if (w > 0) S.weights[k] = w; else delete S.weights[k]; }); }

// الأيام المتتالية اللي سجلت فيها وجبات
export function streak() {
  let d = todayD(); let n = 0;
  if (!mealsOf(dkey(d)).length) d = addDays(d, -1);
  while (mealsOf(dkey(d)).length) { n++; d = addDays(d, -1); }
  return n;
}

// العادات: none → yes → no → none
export function habitState(id, k) {
  if ((S.hlog[k] || []).includes(id)) return 'yes';
  if ((S.hno[k] || []).includes(id)) return 'no';
  return 'none';
}
export function cycleHabit(id, k) {
  mutate(() => {
    const a = S.hlog[k] || []; const z = S.hno[k] || [];
    const st = a.includes(id) ? 'yes' : z.includes(id) ? 'no' : 'none';
    S.hlog[k] = a.filter((x) => x !== id); S.hno[k] = z.filter((x) => x !== id);
    if (st === 'none') S.hlog[k].push(id);
    else if (st === 'yes') S.hno[k].push(id);
  });
}

// ملخص آخر 7 أيام
export function weekStats() {
  let n = 0; let tk = 0; let tp = 0; let hit = 0;
  for (let i = 0; i < 7; i++) {
    const L = mealsOf(dkey(addDays(todayD(), -i)));
    if (!L.length) continue;
    const t = totals(L); n++; tk += t.k; tp += t.p;
    if (t.k >= S.goals.k * 0.9 && t.k <= S.goals.k * 1.1) hit++;
  }
  return { n, avgK: n ? tk / n : 0, avgP: n ? tp / n : 0, hit };
}

export function badges() {
  const l = weightList();
  const first = l.length ? l[0].w : 0;
  const best = l.length ? Math.min(...l.map((x) => x.w)) : 0;
  const lost = first ? first - best : 0;
  const B = [{ i: '🚀', t: 'بداية الرحلة', on: l.length > 0 }];
  [1, 2, 3, 5, 10].forEach((n) => B.push({ i: '🔥', t: 'نزلت ' + n + ' كجم', on: lost >= n }));
  if (S.body.g) B.push({ i: '🏆', t: 'وصلت الهدف', on: !!best && best <= S.body.g });
  B.push({ i: '📅', t: '7 تسجيلات وزن', on: l.length >= 7 });
  B.push({ i: '⚡', t: '7 أيام متتالية', on: streak() >= 7 });
  return B;
}

// تمارين
export function planDay(id) { return S.plan.find((d) => d.id === id) || null; }
export function dayForWeekday(wd) { return S.plan.find((d) => (d.wd || []).includes(wd)) || null; }
export function bestLog(e) {
  const L = e.log || [];
  if (!L.length) return null;
  return L.reduce((b, x) => (x.w > b.w || (x.w === b.w && x.r > b.r) ? x : b), L[0]);
}
export function daysAgo(k) { return Math.round((todayD() - parseKey(k)) / 86400000); }
