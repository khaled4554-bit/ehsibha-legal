import { h, num, f1, MI } from './util.js';
import { S, mutate } from './store.js';
import { sheet, field, toast } from './ui.js';

const inp = (v, ph = '') => h('input', { inputmode: 'decimal', value: v ? String(v) : '', placeholder: ph });

export function openGoalsSheet() {
  const k = inp(S.goals.k); const p = inp(S.goals.p); const c = inp(S.goals.c); const f = inp(S.goals.f);
  const w = inp(S.goals.w); const ht = inp(S.body.h); const g = inp(S.body.g);
  sheet({
    title: 'الأهداف اليومية',
    body: h('div', {},
      h('div', { class: 'g2' }, field(MI.k + ' السعرات (kcal)', k), field(MI.p + ' البروتين (جم)', p), field(MI.c + ' الكارب (جم)', c), field(MI.f + ' الدهون (جم)', f)),
      field(MI.w + ' هدف الماء (مل)', w),
      h('div', { class: 'g2' }, field('الطول (سم)', ht), field('الوزن المطلوب (كجم)', g)),
      h('div', { class: 'hint' }, 'هذي أرقامك أنت. لو تحتاج أهداف دقيقة لحالتك، استشر مختص تغذية.')),
    actions: [{ label: 'إلغاء' }, {
      label: 'حفظ', kind: 'primary',
      onClick: () => {
        mutate(() => {
          S.goals.k = num(k.value) || S.goals.k; S.goals.p = num(p.value) || S.goals.p;
          S.goals.c = num(c.value) || S.goals.c; S.goals.f = num(f.value) || S.goals.f;
          S.goals.w = num(w.value) || S.goals.w; S.body.h = num(ht.value); S.body.g = num(g.value);
        });
        toast('تم حفظ الأهداف ✅');
      },
    }],
  });
}
export { f1 };
