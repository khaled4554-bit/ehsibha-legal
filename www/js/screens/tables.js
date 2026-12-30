import { h, uid } from '../util.js';
import { S, mutate } from '../store.js';
import { ui, icon, sheet, field, toast, confirmSheet } from '../ui.js';
import { shareText, openUrl } from '../native.js';
import * as Acc from '../account.js';
import { avatarEl, visibilityPicker } from './account.js';

export const tui = { id: null, mode: 'mine', feed: null, busy: false };
const goodUrl = (u) => /^https?:\/\//i.test(String(u || '').trim());

const TEMPLATES = [
  { n: 'جدول أوفرلود', c: ['التمرين', 'الأسبوع 1', 'الأسبوع 2', 'الأسبوع 3', 'الأسبوع 4'] },
  { n: 'مشروع', c: ['المهمة', 'الحالة', 'الموعد', 'ملاحظات'] },
  { n: 'جدول فاضي', c: ['العمود 1', 'العمود 2', 'العمود 3'] },
];

function newTable() {
  const name = h('input', { placeholder: 'اسم الجدول' });
  const cols = h('input', { placeholder: 'الأعمدة مفصولة بفاصلة: الاسم، التاريخ، الحالة' });
  const vis = visibilityPicker(false, 'الجدول');
  const chips = h('div', { class: 'chips' }, TEMPLATES.map((t) => h('button', { class: 'chip', onclick: () => { name.value = t.n; cols.value = t.c.join('، '); } }, t.n)));
  sheet({
    title: 'جدول جديد',
    body: h('div', {}, h('div', { class: 'hint' }, 'ابدأ بقالب أو اكتب أعمدتك:'), chips, field('الاسم', name), field('الأعمدة', cols), vis.el),
    actions: [{ label: 'إلغاء' }, {
      label: 'إنشاء', kind: 'primary',
      onClick: () => {
        const c = cols.value.split(/[,،]/).map((x) => x.trim()).filter(Boolean);
        if (!name.value.trim() || !c.length) return false;
        const id = uid();
        mutate(() => { S.tables.unshift({ id, name: name.value.trim(), cols: c, rows: [c.map(() => '')], public: vis.get() }); });
        tui.id = id; ui.render();
        if (vis.get()) { const tb = S.tables.find((x) => x.id === id); if (Acc.signedIn()) { publishTable(tb); } else toast('الجدول خاص حالياً. سجّل دخول لتنشره للمجتمع'); }
      },
    }],
  });
}

function tableSettings(t) {
  const name = h('input', { value: t.name });
  const addCol = h('input', { placeholder: 'عمود جديد' });
  const vis = visibilityPicker(!!t.pubId, 'الجدول');
  const by = h('input', { value: t.by || '', placeholder: 'مثال: اسم صاحب الجدول (للنسبة)' });
  const vid = h('input', { dir: 'ltr', value: t.video || '', placeholder: 'رابط الفيديو (تيك توك، يوتيوب...)' });
  sheet({
    title: 'إعدادات الجدول',
    body: h('div', {}, field('الاسم', name), field('صاحب الجدول (اختياري)', by), field('رابط فيديو الشرح (اختياري)', vid), vis.el, field('إضافة عمود', addCol),
      h('div', { class: 'hint' }, 'احذف عمود:'),
      h('div', { class: 'chips' }, t.cols.map((c, i) => h('button', { class: 'chip', onclick: (e) => { if (t.cols.length < 2) return; mutate(() => { t.cols.splice(i, 1); t.rows.forEach((r) => r.splice(i, 1)); }); e.target.remove(); } }, c + ' ×'))),
      h('div', { class: 'gap8', style: { marginTop: '12px' } },
        h('button', { class: 'btn sm', onclick: () => shareText('ehsibha-t:' + btoa(unescape(encodeURIComponent(JSON.stringify({ name: t.name, by: t.by, video: t.video, cols: t.cols, rows: t.rows })))), t.name) }, icon('copy', 16), ' كود مشاركة'),
        h('button', { class: 'btn sm danger', onclick: () => confirmSheet('حذف الجدول', t.name, 'حذف', () => { mutate(() => { S.tables = S.tables.filter((q) => q.id !== t.id); }); tui.id = null; }) }, icon('trash', 16), ' حذف'))),
    actions: [{ label: 'إلغاء' }, {
      label: 'حفظ', kind: 'primary',
      onClick: async () => {
        mutate(() => { t.name = name.value.trim() || t.name; t.by = by.value.trim(); t.video = goodUrl(vid.value) ? vid.value.trim() : ''; const c = addCol.value.trim(); if (c) { t.cols.push(c); t.rows.forEach((r) => r.push('')); } });
        if (t.pubId) { await Acc.unpublish(t.pubId); mutate(() => { t.pubId = null; }); }
        if (vis.get()) await publishTable(t); else if (!t.pubId) toast('تم الحفظ (خاص)');
      },
    }],
  });
}

async function publishTable(t) {
  if (!Acc.enabled()) { toast('النشر للعامة غير مفعّل في هذه النسخة'); return; }
  if (!Acc.signedIn()) { toast('سجّل دخول من "حسابي" أولاً'); return; }
  const r = await Acc.publish(t);
  if (r.ok) { mutate(() => { t.pubId = r.id; }); toast('تم نشر جدولك للعامة ✅'); } else toast(r.msg || 'ما تم النشر');
}

async function loadFeed() {
  tui.busy = true; ui.render();
  const [r, bl] = await Promise.all([Acc.feed(), Acc.myBlocks()]);
  tui.busy = false; tui.feed = r.ok ? r.list.filter((x) => !bl.includes(x.owner)) : { err: r.msg }; ui.render();
}

function communityView() {
  const box = h('div', {});
  if (!Acc.enabled()) return h('div', { class: 'empty' }, 'مجتمع الجداول غير مفعّل في هذه النسخة بعد.');
  if (tui.feed == null && !tui.busy) loadFeed();
  if (tui.busy || tui.feed == null) return h('div', { class: 'empty' }, 'جاري التحميل...');
  if (tui.feed.err) return h('div', { class: 'empty' }, tui.feed.err);
  if (!tui.feed.length) return h('div', { class: 'empty' }, 'ما فيه جداول منشورة بعد. كن أول من ينشر!');
  tui.feed.forEach((x) => {
    const p = x.profiles || {};
    box.append(h('div', { class: 'card' },
      h('div', { class: 'gap8' }, avatarEl({ emoji: p.avatar_emoji, bg: p.avatar_bg }),
        h('div', { class: 'grow' }, h('b', {}, x.title), h('div', { class: 'mute small' }, (x.creator ? 'صاحب الجدول: ' + x.creator + ' · ' : '') + 'نشره ' + (p.display_name || 'مستخدم')))),
      h('div', { class: 'gap8', style: { marginTop: '10px', flexWrap: 'wrap' } },
        x.video_url && goodUrl(x.video_url) ? h('button', { class: 'btn sm primary', onclick: () => openUrl(x.video_url) }, icon('play', 16), ' شاهد الفيديو') : null,
        h('button', { class: 'btn sm', onclick: () => { mutate(() => { S.tables.unshift({ id: uid(), name: x.title, cols: x.cols, rows: x.rows, by: x.creator || '', video: x.video_url || '' }); }); toast('تمت إضافته لجداولك ✅'); } }, 'أضفه لجداولي'),
        Acc.signedIn() ? h('button', { class: 'btn sm', onclick: async () => { const r = await Acc.report(x.id, 'inappropriate'); toast(r.ok ? 'وصل بلاغك، شكراً' : r.msg); } }, 'إبلاغ') : null,
        Acc.signedIn() ? h('button', { class: 'btn sm danger', onclick: async () => { const r = await Acc.block(x.owner); if (r.ok) { tui.feed = tui.feed.filter((q) => q.owner !== x.owner); ui.render(); toast('تم حظر المستخدم'); } else toast(r.msg); } }, 'حظر') : null)));
  });
  return box;
}

function importCode() {
  const code = h('textarea', { rows: 4, placeholder: 'الصق كود جدول' });
  sheet({
    title: 'استيراد جدول من كود', body: code,
    actions: [{ label: 'إلغاء' }, { label: 'استيراد', kind: 'primary', onClick: () => {
      try {
        const o = JSON.parse(decodeURIComponent(escape(atob(code.value.trim().replace(/^ehsibha-t:/, '')))));
        if (!Array.isArray(o.cols) || !Array.isArray(o.rows)) throw new Error('x');
        mutate(() => { S.tables.unshift({ id: uid(), name: String(o.name || 'جدول').slice(0, 80), cols: o.cols.map(String).slice(0, 20), rows: o.rows.slice(0, 200).map((r) => o.cols.map((_, i) => String((r || [])[i] || ''))), by: String(o.by || ''), video: goodUrl(o.video) ? o.video : '' }); });
        toast('تم الاستيراد ✅');
      } catch (e) { toast('الكود غير صحيح'); return false; }
    } }],
  });
}

function editor(t) {
  const wrap = h('div', { class: 'tbl' });
  const tb = h('table', {});
  tb.append(h('thead', {}, h('tr', {}, t.cols.map((c) => h('th', {}, c)), h('th', {}))));
  const body = h('tbody', {});
  t.rows.forEach((r, ri) => body.append(h('tr', {},
    t.cols.map((_, ci) => h('td', {}, h('input', { value: r[ci] || '', 'aria-label': t.cols[ci], oninput: (e) => { r[ci] = e.target.value; mutate2(); } }))),
    h('td', {}, h('button', { class: 'iconbtn sm bad', 'aria-label': 'حذف الصف', onclick: () => { mutate(() => { t.rows.splice(ri, 1); }); } }, icon('x', 14))))));
  tb.append(body);
  wrap.append(tb);
  return wrap;
}

import { save } from '../store.js';
function mutate2() { save(); }

export function tables() {
  const root = h('div', { class: 'screen' });
  const t = S.tables.find((x) => x.id === tui.id);
  if (!t) {
    root.append(h('div', { class: 'seg', style: { marginBottom: '12px' } },
      h('button', { class: tui.mode === 'mine' ? 'on' : '', onclick: () => { tui.mode = 'mine'; ui.render(); } }, 'جداولي'),
      h('button', { class: tui.mode === 'pub' ? 'on' : '', onclick: () => { tui.mode = 'pub'; tui.feed = null; ui.render(); } }, 'المجتمع')));
    if (tui.mode === 'pub') { root.append(communityView()); return root; }
    root.append(h('div', { class: 'between' }, h('h2', { style: { margin: 0, fontSize: '19px' } }, '📋 جداولي'), h('div', { class: 'gap8' }, h('button', { class: 'btn sm', onclick: importCode }, 'كود'), h('button', { class: 'btn primary', onclick: newTable }, '+ جدول'))));
    if (!S.tables.length) root.append(h('div', { class: 'empty' }, 'سوِّ أي جدول تبغاه: أوفرلود، مشروع، مصاريف... بأعمدتك أنت.'));
    S.tables.forEach((x) => root.append(h('button', { class: 'item', style: { width: '100%', textAlign: 'right' }, onclick: () => { tui.id = x.id; ui.render(); } },
      icon('grid', 22), h('div', { class: 'grow' }, h('div', { class: 't' }, x.name), h('div', { class: 's' }, x.rows.length + ' صفوف · ' + x.cols.length + ' أعمدة')), icon('chevL', 16))));
    return root;
  }
  root.append(h('div', { class: 'between' },
    h('button', { class: 'btn sm', onclick: () => { tui.id = null; ui.render(); } }, icon('chevR', 16), ' الجداول'),
    h('div', { class: 'gap8' }, h('button', { class: 'iconbtn', 'aria-label': 'إعدادات الجدول', onclick: () => tableSettings(t) }, icon('gear', 20)))));
  root.append(h('h2', { style: { fontSize: '19px' } }, t.name));
  if (t.by) root.append(h('div', { class: 'mute small' }, 'صاحب الجدول: ' + t.by));
  if (t.video && goodUrl(t.video)) root.append(h('button', { class: 'btn primary block', style: { margin: '10px 0' }, onclick: () => openUrl(t.video) }, icon('play', 18), 'شاهد فيديو الجدول'));
  root.append(editor(t));
  root.append(h('div', { class: 'center', style: { marginTop: '12px' } }, h('button', { class: 'btn', onclick: () => { mutate(() => { t.rows.push(t.cols.map(() => '')); }); } }, '+ صف')));
  return root;
}
export { toast };
