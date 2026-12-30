import { h, num, nf, f1, dkey, uid } from '../util.js';
import { S, mutate } from '../store.js';
import { ui, icon, sheet, field, toast, confirmSheet } from '../ui.js';
import { addMeal, mealsOf, totals } from '../data.js';
import { openUrl } from '../native.js';
import * as Acc from '../account.js';
import { avatarEl, visibilityPicker } from './account.js';

export const rui = { mode: 'mine', feed: null, busy: false, q: '', cat: '', sort: 'new' };
const CATS = ['فطور', 'غداء وعشاء', 'سناك', 'حلا صحي'];
const remainingK = () => S.goals.k - totals(mealsOf(dkey(ui.sel))).k;
const fits = (r) => { const rem = remainingK(); return rem > 0 && r.k > 0 && r.k <= rem; };
const match = (r) => {
  const q = rui.q.trim().toLowerCase();
  if (q && !(String(r.name).toLowerCase().includes(q) || (r.ing || []).some((x) => String(x).toLowerCase().includes(q)))) return false;
  if (rui.cat === 'fit') return fits(r);
  if (rui.cat) return r.cat === rui.cat;
  return true;
};

const lines = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean);
const goodUrl = (u) => /^https?:\/\//i.test(String(u || '').trim());

function editRecipe(r) {
  const name = h('input', { value: r ? r.name : '', placeholder: 'اسم الوصفة' });
  const time = h('input', { inputmode: 'numeric', value: r && r.time ? String(r.time) : '', placeholder: 'دقيقة' });
  const sv = h('input', { inputmode: 'numeric', value: r && r.servings ? String(r.servings) : '1' });
  const mk = (v) => h('input', { inputmode: 'decimal', value: v ? String(Math.round(v * 10) / 10) : '' });
  const k = mk(r && r.k); const p = mk(r && r.p); const c = mk(r && r.c); const f = mk(r && r.f);
  const ing = h('textarea', { rows: 5, placeholder: 'مكوّن في كل سطر\n200 جم دجاج\n1 كوب رز' }); ing.value = r ? r.ing.join('\n') : '';
  const stp = h('textarea', { rows: 6, placeholder: 'خطوة في كل سطر' }); stp.value = r ? r.steps.join('\n') : '';
  const vid = h('input', { dir: 'ltr', value: r ? r.video || '' : '', placeholder: 'https://youtube.com/...' });
  let cat = r && r.cat || '';
  const catBox = h('div', { class: 'chips' });
  const drawCat = () => catBox.replaceChildren(...CATS.map((c) => h('button', { type: 'button', class: 'chip' + (cat === c ? ' on' : ''), onclick: () => { cat = cat === c ? '' : c; drawCat(); } }, c)));
  drawCat();
  const vis = visibilityPicker(!!(r && r.pubId), 'الوصفة');
  sheet({
    title: r ? 'تعديل الوصفة' : 'وصفة جديدة',
    body: h('div', {}, field('الاسم', name),
      h('div', { class: 'g2' }, field('الوقت (دقيقة)', time), field('عدد الحصص', sv)),
      h('div', { class: 'hint' }, 'القيم الغذائية لكل حصة:'),
      h('div', { class: 'g2' }, field('سعرات', k), field('بروتين', p), field('كارب', c), field('دهون', f)),
      field('التصنيف', catBox), field('المكونات', ing), field('طريقة التحضير', stp), field('رابط فيديو الشرح (اختياري)', vid), vis.el),
    actions: [{ label: 'إلغاء' }, {
      label: 'حفظ', kind: 'primary',
      onClick: async () => {
        if (!name.value.trim()) return false;
        const pp = num(p.value); const cc = num(c.value); const ff = num(f.value);
        const v = { name: name.value.trim(), time: num(time.value), servings: Math.max(1, num(sv.value) || 1), k: num(k.value) || pp * 4 + cc * 4 + ff * 9, p: pp, c: cc, f: ff, ing: lines(ing.value), steps: lines(stp.value), video: goodUrl(vid.value) ? vid.value.trim() : '', cat };
        let target = r ? S.recipes.find((q) => q.id === r.id) : null;
        mutate(() => { if (target) Object.assign(target, v); else { target = { id: uid(), ...v }; S.recipes.unshift(target); } });
        toast('تم حفظ الوصفة ✅');
        if (target.pubId && Acc.signedIn()) { await Acc.unpublishRecipe(target.pubId); mutate(() => { target.pubId = null; }); }
        if (vis.get()) {
          if (!Acc.enabled() || !Acc.signedIn()) { toast('الوصفة خاصة حالياً. سجّل دخول لتنشرها للمجتمع'); return; }
          const res = await Acc.publishRecipe(target);
          if (res.ok) { mutate(() => { target.pubId = res.id; }); toast('تم نشر وصفتك للمجتمع ✅'); } else toast(res.msg || 'ما تم النشر');
        }
      },
    }],
  });
}

function viewRecipe(r, community = false) {
  const body = h('div', {},
    h('div', { class: 'mute small ltr', style: { marginBottom: '8px' } }, nf(r.k) + ' kcal · P ' + f1(r.p) + ' · C ' + f1(r.c) + ' · F ' + f1(r.f) + ' (لكل حصة)'),
    h('div', { class: 'mute small' }, [r.time ? '⏱️ ' + r.time + ' دقيقة' : '', '🍽️ ' + r.servings + ' حصص'].filter(Boolean).join(' · ')),
    r.video ? h('button', { class: 'btn block', style: { marginTop: '10px' }, onclick: () => openUrl(r.video) }, icon('play', 18), 'شاهد فيديو الشرح') : null,
    r.ing.length ? h('div', {}, h('h3', {}, 'المكونات'), h('ul', { class: 'plainlist' }, r.ing.map((x) => h('li', {}, x)))) : null,
    r.steps.length ? h('div', {}, h('h3', {}, 'الطريقة'), h('ol', { class: 'plainlist' }, r.steps.map((x) => h('li', {}, x)))) : null);
  const s = sheet({
    title: r.name, body,
    actions: [
      community ? { label: 'أضفها لوصفاتي', onClick: () => { mutate(() => { S.recipes.unshift({ id: uid(), name: r.name, time: r.time, servings: r.servings, k: r.k, p: r.p, c: r.c, f: r.f, ing: r.ing, steps: r.steps, video: r.video, cat: r.cat || '' }); }); toast('تمت الإضافة لوصفاتك ✅'); Acc.bumpRecipeSave(r.id); } } : { label: 'تعديل', onClick: () => { setTimeout(() => editRecipe(r), 0); } },
      { label: '+ أضف حصة للوجبات', kind: 'primary', onClick: () => { addMeal(dkey(ui.sel), { name: r.name, k: r.k, p: r.p, c: r.c, f: r.f }); toast('تمت إضافة الوصفة لوجباتك ✅'); } },
    ],
  });
  return s;
}

async function loadFeed() {
  rui.busy = true; ui.render();
  const [res, bl] = await Promise.all([Acc.feedRecipes(rui.sort), Acc.myBlocks()]);
  rui.busy = false; rui.feed = res.ok ? res.list.filter((x) => !bl.includes(x.owner)) : { err: res.msg }; ui.render();
}

function toRec(x) { return { id: x.id, name: x.name, time: x.time_min, servings: x.servings, k: +x.k, p: +x.p, c: +x.c, f: +x.f, ing: x.ing || [], steps: x.steps || [], video: x.video_url || '', cat: x.category || '', saves: x.saves || 0 }; }

function communityRow(x) {
  const p = x.profiles || {}; const rec = toRec(x);
  return h('div', { class: 'card' },
    h('div', { class: 'gap8' }, avatarEl({ emoji: p.avatar_emoji, bg: p.avatar_bg }),
      h('div', { class: 'grow' }, h('b', {}, x.name), h('div', { class: 'mute small' }, 'نشرها ' + (p.display_name || 'مستخدم') + ' · ' + nf(rec.k) + ' kcal · P ' + f1(rec.p) + 'g' + (rec.saves ? ' · حُفظت ' + nf(rec.saves) : '')))),
    h('div', { class: 'gap8', style: { marginTop: '10px', flexWrap: 'wrap' } },
      h('button', { class: 'btn sm primary', onclick: () => viewRecipe(rec, true) }, 'عرض الوصفة'),
      Acc.signedIn() ? h('button', { class: 'btn sm', onclick: async () => { const rr = await Acc.reportRecipe(x.id, 'inappropriate'); toast(rr.ok ? 'وصل بلاغك، شكراً' : rr.msg); } }, 'إبلاغ') : null,
      Acc.signedIn() ? h('button', { class: 'btn sm danger', onclick: async () => { const rr = await Acc.block(x.owner); if (rr.ok) { rui.feed = rui.feed.filter((q) => q.owner !== x.owner); ui.render(); toast('تم حظر المستخدم'); } else toast(rr.msg); } }, 'حظر') : null));
}

function mineRow(r) {
  return h('div', { class: 'item' },
    h('button', { class: 'grow', style: { textAlign: 'right', background: 'none', border: 0, color: 'inherit', font: 'inherit' }, onclick: () => viewRecipe(r) },
      h('div', { class: 't' }, r.name), h('div', { class: 's' }, (r.video ? '🎬 ' : '') + (r.cat ? r.cat + ' · ' : '') + (r.time ? r.time + ' د · ' : '') + '🥩 ' + f1(r.p) + 'g')),
    h('div', { class: 'k' }, '⚡ ' + nf(r.k)),
    h('button', { class: 'iconbtn sm bad', 'aria-label': 'حذف', onclick: () => confirmSheet('حذف الوصفة', r.name, 'حذف', () => { if (r.pubId) Acc.unpublishRecipe(r.pubId); mutate(() => { S.recipes = S.recipes.filter((q) => q.id !== r.id); }); }) }, icon('trash', 16)));
}

// شريط البحث والتصنيفات (يحدّث القائمة فقط بدون ما يضيع التركيز)
function filterBar(listBox, fill) {
  const q = h('input', { type: 'search', placeholder: 'ابحث باسم الوصفة أو مكوّن', value: rui.q, style: { width: '100%', background: 'var(--card)', border: '1px solid var(--line)', borderRadius: '14px', padding: '12px', fontSize: '16px' } });
  q.addEventListener('input', () => { rui.q = q.value; fill(); });
  const chips = h('div', { class: 'chips', style: { marginTop: '10px' } });
  const drawChips = () => chips.replaceChildren(...[['', 'الكل'], ['fit', 'ضمن احتياجك'], ...CATS.map((c) => [c, c])].map(([v, t]) =>
    h('button', { class: 'chip' + (rui.cat === v ? ' on' : ''), onclick: () => { rui.cat = v; drawChips(); fill(); } }, t)));
  drawChips();
  return h('div', { style: { marginBottom: '8px' } }, q, chips);
}

function communityRecipes() {
  if (!Acc.enabled()) return h('div', { class: 'empty' }, 'مجتمع الوصفات غير مفعّل في هذه النسخة بعد.');
  if (rui.feed == null && !rui.busy) loadFeed();
  if (rui.busy || rui.feed == null) return h('div', { class: 'empty' }, 'جاري التحميل...');
  if (rui.feed.err) return h('div', { class: 'empty' }, rui.feed.err);
  if (!rui.feed.length) return h('div', { class: 'empty' }, 'ما فيه وصفات منشورة بعد. كن أول من ينشر!');
  const box = h('div', {}); const list = h('div', {});
  const fill = () => { const L = rui.feed.filter((x) => match(toRec(x))); list.replaceChildren(...(L.length ? L.map(communityRow) : [h('div', { class: 'empty' }, 'ما فيه وصفات تطابق بحثك.')])); };
  box.append(filterBar(list, fill),
    h('div', { class: 'seg', style: { marginBottom: '10px' } },
      h('button', { class: rui.sort === 'new' ? 'on' : '', onclick: () => { rui.sort = 'new'; rui.feed = null; ui.render(); } }, 'الأحدث'),
      h('button', { class: rui.sort === 'saves' ? 'on' : '', onclick: () => { rui.sort = 'saves'; rui.feed = null; ui.render(); } }, 'الأكثر حفظاً')), list);
  fill();
  return box;
}

export function recipesView() {
  const root = h('div', {});
  root.append(h('div', { class: 'seg', style: { marginBottom: '12px' } },
    h('button', { class: rui.mode === 'mine' ? 'on' : '', onclick: () => { rui.mode = 'mine'; ui.render(); } }, 'وصفاتي'),
    h('button', { class: rui.mode === 'pub' ? 'on' : '', onclick: () => { rui.mode = 'pub'; rui.feed = null; ui.render(); } }, 'وصفات المجتمع')));
  if (rui.mode === 'pub') { root.append(communityRecipes()); return root; }
  root.append(h('div', { class: 'between' }, h('h2', { style: { margin: 0, fontSize: '19px' } }, '📖 وصفاتي (' + S.recipes.length + ')'),
    h('button', { class: 'btn primary', onclick: () => editRecipe() }, '+ وصفة')));
  if (!S.recipes.length) { root.append(h('div', { class: 'empty' }, 'ما عندك وصفات بعد. أضف وصفتك الأولى بمكوناتها وخطواتها ورابط فيديو الشرح.')); return root; }
  const list = h('div', {});
  const fill = () => { const L = S.recipes.filter(match); list.replaceChildren(...(L.length ? L.map(mineRow) : [h('div', { class: 'empty' }, rui.cat === 'fit' ? 'ما فيه وصفة سعراتها ضمن المتبقي لك اليوم.' : 'ما فيه وصفات تطابق بحثك.')])); };
  root.append(filterBar(list, fill), list);
  fill();
  return root;
}
