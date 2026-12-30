import { h, num, nf, f1, dkey, todayD, addDays, dateLabel, MI } from '../util.js';
import { S } from '../store.js';
import { ui, sheet, field, toast, icon } from '../ui.js';
import { shareText } from '../native.js';
import { weightList, lastWeight, setWeight, badges, streak, mealsOf, totals, waterOf } from '../data.js';

const pr = { r: 'week' };
const RANGES = { day: [1, 'اليوم'], week: [7, 'آخر 7 أيام'], month: [30, 'آخر 30 يوم'] };

function rangeCard() {
  const n = RANGES[pr.r][0]; const G = S.goals; const rows = [];
  for (let i = n - 1; i >= 0; i--) { const k = dkey(addDays(todayD(), -i)); const L = mealsOf(k); rows.push({ L, t: totals(L), w: waterOf(k) }); }
  const lg = rows.filter((x) => x.L.length);
  const avg = (f, a) => (a.length ? a.reduce((s, x) => s + f(x), 0) / a.length : 0);
  const hit = lg.filter((x) => x.t.k >= G.k * 0.9 && x.t.k <= G.k * 1.1).length;
  const seg = h('div', { class: 'seg' }, Object.keys(RANGES).map((k) => h('button', { class: pr.r === k ? 'on' : '', onclick: () => { pr.r = k; ui.render(); } }, k === 'day' ? 'يوم' : k === 'week' ? 'أسبوع' : 'شهر')));
  const card = h('div', { class: 'card' }, seg, h('h2', { style: { marginTop: '12px' } }, RANGES[pr.r][1]));
  const bar = (label, v, g, c) => h('div', { style: { marginTop: '10px' } }, h('div', { class: 'between small' }, h('span', {}, label), h('span', { class: 'mute ltr' }, nf(v) + ' / ' + nf(g))), h('div', { class: 'bar' }, h('i', { style: { width: Math.min(100, g ? (v / g) * 100 : 0) + '%', background: c } })));
  if (n === 1) {
    const x = rows[0];
    card.append(bar(MI.k + ' السعرات', x.t.k, G.k, 'var(--kcal)'), bar(MI.p + ' البروتين (g)', x.t.p, G.p, 'var(--p)'), bar(MI.c + ' الكارب (g)', x.t.c, G.c, 'var(--c)'), bar(MI.f + ' الدهون (g)', x.t.f, G.f, 'var(--f)'), bar(MI.w + ' الماء (مل)', x.w, G.w, 'var(--c)'));
    return card;
  }
  const W = 320; const H = 110; const mx = Math.max(G.k * 1.3, ...rows.map((x) => x.t.k)); const bw = (W - 8) / n;
  const share = h('button', { class: 'btn sm block', style: { marginTop: '10px' }, onclick: async () => { const r = await shareText('ملخصي في احسبها (' + RANGES[pr.r][1] + ')\n' + MI.k + ' متوسط السعرات: ' + nf(avg((x) => x.t.k, lg)) + '\n' + MI.p + ' متوسط البروتين: ' + nf(avg((x) => x.t.p, lg)) + 'g\n📅 أيام مسجلة: ' + lg.length + '/' + n + '\n🔥 تسلسل التسجيل: ' + streak() + ' يوم', 'ملخصي'); if (r === 'copied') toast('تم نسخ الملخص'); } }, '📤 شارك ملخصك');
  const bars = rows.map((x, i) => { const hh = (x.t.k / mx) * (H - 12); const over = x.t.k > G.k * 1.1; return `<rect x="${(4 + i * bw + bw * 0.15).toFixed(1)}" y="${(H - 6 - hh).toFixed(1)}" width="${(bw * 0.7).toFixed(1)}" height="${Math.max(hh, x.L.length ? 2 : 0).toFixed(1)}" rx="2" fill="${over ? 'var(--bad)' : 'var(--accent)'}"/>`; }).join('');
  const gy = H - 6 - (G.k / mx) * (H - 12);
  card.append(h('div', { class: 'chart', html: `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="السعرات اليومية">${bars}<line x1="0" x2="${W}" y1="${gy.toFixed(1)}" y2="${gy.toFixed(1)}" stroke="var(--mute)" stroke-dasharray="4 4"/></svg>` }),
    h('div', { class: 'hint', style: { marginTop: '0' } }, 'الخط المتقطع = هدفك اليومي'),
    h('div', { class: 'stats3', style: { marginTop: '10px' } },
      h('div', { class: 'stat' }, h('div', { class: 'l' }, 'أيام مسجلة'), h('div', { class: 'v' }, lg.length + '/' + n)),
      h('div', { class: 'stat' }, h('div', { class: 'l' }, 'متوسط السعرات'), h('div', { class: 'v' }, nf(avg((x) => x.t.k, lg)))),
      h('div', { class: 'stat' }, h('div', { class: 'l' }, 'متوسط البروتين'), h('div', { class: 'v' }, nf(avg((x) => x.t.p, lg)) + 'g'))),
    h('div', { class: 'mute small', style: { marginTop: '8px' } }, 'ماء: متوسط ' + nf(avg((x) => x.w, rows.filter((x) => x.w))) + ' مل · أيام قريبة من الهدف: ' + hit + ' · تسلسل التسجيل: ' + streak() + ' يوم'), share);
  return card;
}

function chart(list) {
  const pts = list.slice(-30);
  if (pts.length < 2) return h('div', { class: 'empty', style: { padding: '18px' } }, 'سجّل وزنك مرتين على الأقل لرؤية الرسم');
  const W = 320; const H = 120; const ws = pts.map((p) => p.w);
  const mn = Math.min(...ws) - 0.5; const mx = Math.max(...ws) + 0.5;
  const x = (i) => 8 + (i * (W - 16)) / (pts.length - 1);
  const y = (v) => H - 10 - ((v - mn) / (mx - mn)) * (H - 20);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.w).toFixed(1)).join(' ');
  return h('div', { class: 'chart', html: `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="رسم الوزن"><path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.w).toFixed(1)}" r="3" fill="var(--accent)"/>`).join('')}</svg>` });
}

function weightHistory() {
  const rows = weightList().slice().reverse(); const edits = {}; const del = new Set();
  const box = h('div', {});
  const draw = () => box.replaceChildren(...(rows.length ? rows.filter((r) => !del.has(r.k)).map((r) => h('div', { class: 'wrow' }, h('span', { class: 'small mute', style: { width: '78px' } }, r.k),
    h('input', { inputmode: 'decimal', value: String(r.w), oninput: (e) => { edits[r.k] = num(e.target.value); } }), h('span', { class: 'mute small' }, 'كجم'),
    h('button', { class: 'iconbtn sm bad', 'aria-label': 'حذف', onclick: () => { del.add(r.k); draw(); } }, icon('trash', 16)))) : [h('div', { class: 'hint' }, 'ما فيه أوزان مسجلة.')]));
  draw();
  sheet({ title: 'سجل الأوزان', body: box, actions: [{ label: 'إلغاء' }, { label: 'حفظ', kind: 'primary', onClick: () => { del.forEach((k) => setWeight(k, 0)); Object.keys(edits).forEach((k) => { if (!del.has(k) && edits[k] >= 20 && edits[k] <= 400) setWeight(k, edits[k]); }); toast('تم تحديث الأوزان'); } }] });
}

function weightSheet() {
  const k = dkey(todayD()); const w = h('input', { inputmode: 'decimal', value: S.weights[k] ? String(S.weights[k]) : '', placeholder: 'كجم' });
  sheet({
    title: 'وزن اليوم', body: field('وزنك (كجم)', w),
    actions: [{ label: 'إلغاء' }, { label: 'حفظ', kind: 'primary', onClick: () => { const v = num(w.value); if (!v || v < 20 || v > 400) return false; setWeight(k, v); toast('تم حفظ الوزن ✅'); } }],
  });
}

export function progress() {
  const root = h('div', { class: 'screen' });
  root.append(rangeCard());
  const list = weightList(); const cur = lastWeight(); const first = list.length ? list[0].w : 0;
  const diff = cur && first ? cur - first : 0;
  const bmi = cur && S.body.h ? cur / Math.pow(S.body.h / 100, 2) : 0;
  root.append(h('div', { class: 'card' },
    h('div', { class: 'between' }, h('h2', {}, '⚖️ الوزن'), h('div', { class: 'gap8' }, h('button', { class: 'btn sm', onclick: weightHistory }, 'السجل'), h('button', { class: 'btn primary sm', onclick: weightSheet }, '+ سجّل'))),
    h('div', { class: 'wbig' }, cur ? f1(cur) : '—', h('small', {}, ' كجم')),
    cur && list.length > 1 ? h('div', { class: 'mute small' }, (diff <= 0 ? '⬇️ نزلت ' : '⬆️ زدت ') + f1(Math.abs(diff)) + ' كجم منذ البداية') : null,
    S.body.g && cur ? h('div', { class: 'mute small' }, 'باقي للهدف: ' + f1(Math.max(0, cur - S.body.g)) + ' كجم') : null,
    bmi ? h('div', { class: 'mute small' }, 'مؤشر كتلة الجسم: ' + f1(bmi)) : null,
    chart(list)));

  root.append(h('div', { class: 'card' }, h('h2', {}, '🏅 الإنجازات'),
    h('div', { class: 'badges' }, badges().map((b) => h('div', { class: 'bd' + (b.on ? ' on' : '') }, h('span', {}, b.i), h('small', {}, b.t))))));
  return root;
}
export { ui, dateLabel };
