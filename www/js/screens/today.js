import { h, nf, f1, dkey, num, MI } from '../util.js';
import { S } from '../store.js';
import { ui, icon, gauge, weekStrip, toast, sheet } from '../ui.js';
import { mealsOf, totals, waterOf, addWater, undoWater, streak, setWaterList } from '../data.js';
import * as Ent from '../ent.js';
import { showPaywall } from '../paywall.js';
import { openMealSheet } from './food.js';
import { openGoalsSheet } from '../goals.js';
import { wui } from './workout.js';

export function today() {
  const k = dkey(ui.sel); const L = mealsOf(k); const t = totals(L); const G = S.goals; const st = Ent.status();
  const con = ui.calMode === 'con';
  const root = h('div', { class: 'screen' });

  root.append(weekStrip());

  // السعرات
  const remK = G.k - t.k;
  const rm = (G.p - t.p);
  const sk = streak();
  const msg = (!L.length ? 'ابدأ سجّل أول وجبة لك' : (remK >= 0 ? 'باقي ' + nf(remK) + ' سعرة اليوم' : 'تجاوزت هدفك بـ ' + nf(-remK) + ' سعرة')) + (sk > 1 ? ' · ' + nf(sk) + ' أيام متتالية' : '');
  root.append(h('div', { class: 'card gauge-card' },
    h('div', { class: 'gauge' }, gauge(t.k, G.k), h('div', { class: 'gv' }, h('b', {}, nf(t.k)), h('small', {}, 'من ' + nf(G.k) + ' kcal'))),
    h('div', { class: 'trio' },
      h('div', {}, h('div', { class: 'l' }, MI.k + ' المستهلك'), h('div', { class: 'v' }, nf(t.k))),
      h('div', {}, h('div', { class: 'l' }, 'المتبقي'), h('div', { class: 'v', style: { color: remK < 0 ? 'var(--bad)' : '' } }, nf(remK))),
      h('div', {}, h('div', { class: 'l' }, MI.p + ' بروتين باقي'), h('div', { class: 'v' }, rm > 0 ? nf(rm) + 'g' : '✅'))),
    h('div', { class: 'msg center mute small', style: { marginTop: '10px' } }, msg),
    h('div', { class: 'gap8', style: { marginTop: '12px' } },
      h('button', { class: 'btn primary grow', onclick: () => openMealSheet() }, '+ إضافة وجبة 🍽️'),
      h('button', { class: 'btn sm', onclick: openGoalsSheet }, 'الأهداف'))));

  // الماكروز
  const mc = (em, name, v, g, color) => {
    const shownV = con ? v : Math.max(0, g - v);
    return h('div', { class: 'mc', style: { '--mcc': color } }, h('span', { class: 'em' }, em), h('div', { class: 'n' }, name + (con ? '' : ' المتبقي')),
      h('div', { class: 'v' }, nf(shownV), h('small', {}, ' / ' + nf(g) + 'g')),
      h('div', { class: 'bar' }, h('i', { style: { width: Math.min(100, g ? (v / g) * 100 : 0) + '%', background: color } })));
  };
  root.append(h('div', { class: 'seg', style: { marginTop: '4px' } },
    h('button', { class: con ? 'on' : '', onclick: () => { ui.calMode = 'con'; ui.render(); } }, 'المستهلك'),
    h('button', { class: con ? '' : 'on', onclick: () => { ui.calMode = 'rem'; ui.render(); } }, 'المتبقي')));
  root.append(h('div', { class: 'macros' }, mc(MI.p, 'بروتين', t.p, G.p, 'var(--p)'), mc(MI.c, 'كارب', t.c, G.c, 'var(--c)'), mc(MI.f, 'دهون', t.f, G.f, 'var(--f)')));

  // الماء
  const w = waterOf(k); const wIn = h('input', { inputmode: 'numeric', placeholder: 'مل' });
  const addW = (ml) => { if (ml > 0) addWater(k, ml); };
  root.append(h('div', { class: 'card' },
    h('div', { class: 'between' }, h('h2', {}, MI.w + ' الماء'), h('div', { class: 'gap8' }, h('div', { class: 'ltr', style: { fontWeight: 700 } }, nf(w) + ' / ' + nf(G.w) + ' مل'), h('button', { class: 'iconbtn sm', 'aria-label': 'تعديل الماء', onclick: () => editWater(k) }, icon('edit', 16)))),
    h('div', { class: 'bar', style: { height: '10px' } }, h('i', { style: { width: Math.min(100, G.w ? (w / G.w) * 100 : 0) + '%', background: 'var(--c)' } })),
    h('div', { class: 'chips', style: { marginTop: '12px' } },
      [250, 330, 500].map((ml) => h('button', { class: 'chip', onclick: () => addW(ml) }, '+' + ml)),
      h('button', { class: 'chip', onclick: () => undoWater(k) }, '↩ تراجع')),
    h('div', { class: 'inl', style: { marginTop: '8px' } }, wIn, h('button', { class: 'btn', onclick: () => addW(num(wIn.value)) }, '+ أضف'))));

  return root;
}

function editWater(k) {
  let list = [...(waterOf(k) ? (S.water[k] || []) : [])];
  const box = h('div', {});
  const draw = () => {
    box.replaceChildren(...list.map((v, i) => h('div', { class: 'wrow' }, h('span', {}, MI.w),
      h('input', { inputmode: 'numeric', value: String(v), oninput: (e) => { list[i] = num(e.target.value); } }), h('span', { class: 'mute small' }, 'مل'),
      h('button', { class: 'iconbtn sm bad', 'aria-label': 'حذف', onclick: () => { list.splice(i, 1); draw(); } }, icon('trash', 16)))),
      h('button', { class: 'btn sm', style: { marginTop: '10px' }, onclick: () => { list.push(250); draw(); } }, '+ إضافة كمية'),
      list.length ? null : h('div', { class: 'hint' }, 'ما سجلت ماء اليوم.'));
  };
  draw();
  sheet({ title: 'تعديل ماء اليوم', body: h('div', {}, h('div', { class: 'hint', style: { marginTop: 0 } }, 'عدّل أي كمية أو احذفها أو أضف كمية جديدة.'), box),
    actions: [{ label: 'إلغاء' }, { label: 'حفظ', kind: 'primary', onClick: () => { setWaterList(k, list); toast('تم تحديث الماء'); } }] });
}
export { f1, toast };
