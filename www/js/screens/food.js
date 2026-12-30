import { h, num, nf, f1, dkey, addDays, MI } from '../util.js';
import { S, mutate } from '../store.js';
import { ui, icon, sheet, field, toast, weekStrip } from '../ui.js';
import { mealsOf, totals, addMeal, updateMeal, removeMeal, copyDay, recents } from '../data.js';
import { openBarcode } from '../barcode.js';
import { recipesView } from './recipes.js';
import { communityList, publishItem } from './community.js';

export const fui = { mode: 'meals' };

const inp = (v, ph = '', mode = 'decimal') => h('input', { inputmode: mode, value: v != null && v !== '' ? String(v) : '', placeholder: ph });

export function openMealSheet(edit) {
  const k = dkey(ui.sel);
  const name = h('input', { value: edit ? edit.name : '', placeholder: 'مثال: رز ودجاج' });
  const kc = inp(edit ? Math.round(edit.k) : ''); const pr = inp(edit ? f1(edit.p) : '');
  const cb = inp(edit ? f1(edit.c) : ''); const fa = inp(edit ? f1(edit.f) : '');
  const keep = h('input', { type: 'checkbox' });
  const qty = inp(1, '1');
  let sh;

  const quick = [];
  if (!edit) {
    quick.push(h('button', { class: 'btn block', onclick: () => { sh.close(); openBarcode(); } }, icon('barcode', 20), 'باركود منتج'));
    const addQuick = (m) => { addMeal(k, m); toast('تمت الإضافة ✅'); sh.close(); };
    const chips = [];
    S.saved.forEach((m) => chips.push(h('span', { class: 'qchip' },
      h('button', { class: 'chip', onclick: () => addQuick(m) }, m.name + ' · ' + nf(m.k)),
      h('button', { class: 'chipx', 'aria-label': 'حذف من المحفوظات', onclick: (e) => { mutate(() => { S.saved = S.saved.filter((q) => q.id !== m.id); }); e.target.closest('.qchip').remove(); } }, '×'))));
    recents().forEach((m) => chips.push(h('button', { class: 'chip', onclick: () => addQuick(m) }, m.name + ' · ' + nf(m.k))));
    if (chips.length) quick.push(h('div', { class: 'hint' }, 'محفوظة ومتكررة (اضغط للإضافة):'), h('div', { class: 'chips' }, chips));
  }

  sh = sheet({
    title: edit ? 'تعديل الوجبة' : 'إضافة وجبة',
    body: h('div', {},
      quick,
      field('اسم الوجبة', name),
      h('div', { class: 'g2' }, field(MI.k + ' سعرات (kcal)', kc), field(MI.p + ' بروتين (جم)', pr), field(MI.c + ' كارب (جم)', cb), field(MI.f + ' دهون (جم)', fa)),
      field('⚖️ الكمية (عدد الحصص)', qty),
      h('div', { class: 'hint' }, 'لو تركت السعرات فاضية تنحسب من الماكروز. الكمية تضرب كل القيم (مثلاً 2 = حصتين، 0.5 = نصف حصة).'),
      edit ? null : h('label', { class: 'chk' }, keep, 'احفظ هذي الوجبة في قائمتي')),
    actions: [{ label: 'إلغاء' }, {
      label: 'حفظ', kind: 'primary',
      onClick: () => {
        const p = num(pr.value); const c = num(cb.value); const f = num(fa.value);
        let kcal = num(kc.value);
        if (edit) {
          const macrosChanged = Math.round(p * 10) !== Math.round(edit.p * 10) || Math.round(c * 10) !== Math.round(edit.c * 10) || Math.round(f * 10) !== Math.round(edit.f * 10);
          if (kcal === Math.round(edit.k) && macrosChanged) kcal = p * 4 + c * 4 + f * 9;
        }
        if (!kcal) kcal = p * 4 + c * 4 + f * 9;
        if (!kcal && !name.value.trim()) return false;
        const q = num(qty.value) > 0 ? num(qty.value) : 1;
        const m = { name: name.value.trim() || 'وجبة', k: kcal * q, p: p * q, c: c * q, f: f * q };
        if (edit) updateMeal(k, edit.id, m);
        else {
          addMeal(k, m);
          if (keep.checked) mutate(() => { S.saved.push({ id: Date.now() + Math.random(), ...m }); });
        }
      },
    }],
  });
}

export function food() {
  const k = dkey(ui.sel); const L = mealsOf(k); const t = totals(L);
  const root = h('div', { class: 'screen' });
  root.append(h('div', { class: 'seg', style: { marginBottom: '12px' } },
    h('button', { class: fui.mode === 'meals' ? 'on' : '', onclick: () => { fui.mode = 'meals'; ui.render(); } }, '🍽️ الوجبات'),
    h('button', { class: fui.mode === 'recipes' ? 'on' : '', onclick: () => { fui.mode = 'recipes'; ui.render(); } }, '📖 الوصفات'),
    h('button', { class: fui.mode === 'comm' ? 'on' : '', onclick: () => { fui.mode = 'comm'; ui.render(); } }, '🌍 المجتمع')));
  if (fui.mode === 'recipes') { root.append(recipesView()); return root; }
  if (fui.mode === 'comm') {
    root.append(h('div', { class: 'hint', style: { marginTop: 0 } }, 'وجبات ينشرها المستخدمون. اضغط "أضف لليوم" لإضافتها لوجبات اليوم المختار. لنشر وجبتك اضغط أيقونة المشاركة بجنب الوجبة.'),
      communityList('meal', { summary: (p) => '⚡ ' + nf(p.k) + ' ' + MI.p + ' ' + f1(p.p) + 'g', addLabel: 'أضف لليوم', onAdd: (p, t) => { addMeal(dkey(ui.sel), { name: t, k: p.k, p: p.p, c: p.c, f: p.f }); toast('تمت إضافتها ✅'); } }));
    return root;
  }
  root.append(weekStrip());

  root.append(h('div', { class: 'between', style: { marginTop: '18px' } },
    h('div', {}, h('h2', { style: { margin: 0, fontSize: '19px' } }, '🍽️ الوجبات (' + L.length + ')'),
      h('div', { class: 'mute small ltr' }, MI.k + nf(t.k) + '  ' + MI.p + nf(t.p) + '  ' + MI.c + nf(t.c) + '  ' + MI.f + nf(t.f))),
    h('button', { class: 'btn primary', onclick: () => openMealSheet() }, '+ وجبة')));

  if (!L.length) root.append(h('div', { class: 'empty' }, '🍽️ ما فيه وجبات لهذا اليوم'));
  L.forEach((m) => root.append(h('div', { class: 'item' },
    h('span', { class: 'ic-em' }, '🍽️'), h('div', { class: 'grow' }, h('div', { class: 't' }, m.name), h('div', { class: 's' }, MI.p + ' ' + f1(m.p) + 'g  ' + MI.c + ' ' + f1(m.c) + 'g  ' + MI.f + ' ' + f1(m.f) + 'g')),
    h('div', { class: 'k' }, MI.k + ' ' + nf(m.k)),
    h('button', { class: 'iconbtn sm', 'aria-label': 'نشر للمجتمع', onclick: () => publishItem('meal', m.name, { k: Math.round(m.k), p: m.p, c: m.c, f: m.f }) }, icon('share', 16)),
    h('button', { class: 'iconbtn sm', 'aria-label': 'تعديل', onclick: () => openMealSheet(m) }, icon('edit', 16)),
    h('button', { class: 'iconbtn sm bad', 'aria-label': 'حذف', onclick: () => { const undo = removeMeal(k, m.id); toast('تم حذف الوجبة', { label: 'تراجع', fn: undo }); } }, icon('trash', 16)))));

  const y = dkey(addDays(ui.sel, -1));
  if (mealsOf(y).length) {
    root.append(h('div', { class: 'center', style: { marginTop: '16px' } },
      h('button', { class: 'btn sm', onclick: () => { const n = copyDay(y, k); toast('تم نسخ ' + n + ' وجبات من أمس'); } }, icon('copy', 16), ' انسخ وجبات اليوم السابق')));
  }
  return root;
}
