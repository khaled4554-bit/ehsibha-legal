// واجهة مجتمع مشتركة للتمارين والوجبات: تصفح، ترتيب، إضافة لحسابك، إبلاغ، حظر
import { h, nf } from '../util.js';
import { toast } from '../ui.js';
import * as Acc from '../account.js';
import { avatarEl } from './account.js';

const cst = { workout: { sort: 'new' }, meal: { sort: 'new' } };

export async function publishItem(kind, title, payload) {
  if (!Acc.enabled()) { toast('المجتمع غير مفعّل في هذه النسخة بعد'); return; }
  if (!Acc.signedIn()) { toast('سجّل دخول من تبويب حسابي عشان تنشر'); return; }
  const r = await Acc.publishItem(kind, title, payload);
  toast(r.ok ? 'تم النشر للمجتمع 🌍' : (r.msg || 'ما تم النشر'));
}

// يرجع عنصر يحمّل نفسه ويحدّث نفسه (يصلح داخل الشاشات والنوافذ)
export function communityList(kind, { summary, addLabel, onAdd, emptyText }) {
  const box = h('div', {}); const st = cst[kind];
  const load = async () => {
    box.replaceChildren(h('div', { class: 'empty' }, 'جاري التحميل...'));
    const [res, bl] = await Promise.all([Acc.feedItems(kind, st.sort), Acc.myBlocks()]);
    if (!res.ok) { box.replaceChildren(h('div', { class: 'empty' }, res.msg || 'تعذر التحميل')); return; }
    let list = res.list.filter((x) => !bl.includes(x.owner));
    const draw = () => box.replaceChildren(
      h('div', { class: 'seg', style: { marginBottom: '10px' } },
        h('button', { class: st.sort === 'new' ? 'on' : '', onclick: () => { st.sort = 'new'; load(); } }, 'الأحدث'),
        h('button', { class: st.sort === 'saves' ? 'on' : '', onclick: () => { st.sort = 'saves'; load(); } }, 'الأكثر إضافة')),
      ...(list.length ? list.map(row) : [h('div', { class: 'empty' }, emptyText || 'ما فيه شي منشور بعد. كن أول من ينشر!')]));
    const row = (x) => {
      const p = x.profiles || {};
      return h('div', { class: 'card' },
        h('div', { class: 'gap8' }, avatarEl({ emoji: p.avatar_emoji, bg: p.avatar_bg }),
          h('div', { class: 'grow' }, h('b', {}, x.title), h('div', { class: 'mute small' }, 'نشرها ' + (p.display_name || 'مستخدم') + ' · ' + summary(x.payload) + (x.saves ? ' · أُضيفت ' + nf(x.saves) : '')))),
        h('div', { class: 'gap8', style: { marginTop: '10px', flexWrap: 'wrap' } },
          h('button', { class: 'btn sm primary', onclick: () => { onAdd(x.payload, x.title); Acc.bumpItemSave(x.id); } }, addLabel),
          Acc.signedIn() ? h('button', { class: 'btn sm', onclick: async () => { const r = await Acc.reportItem(x.id, 'inappropriate'); toast(r.ok ? 'وصل بلاغك، شكراً' : r.msg); } }, 'إبلاغ') : null,
          Acc.signedIn() ? h('button', { class: 'btn sm danger', onclick: async () => { const r = await Acc.block(x.owner); if (r.ok) { list = list.filter((q) => q.owner !== x.owner); draw(); toast('تم حظر المستخدم'); } else toast(r.msg); } }, 'حظر') : null));
    };
    draw();
  };
  if (!Acc.enabled()) return h('div', { class: 'empty' }, 'المجتمع غير مفعّل في هذه النسخة بعد.');
  load();
  return box;
}
