import { h, num, f1, WD, WS, dkey, addDays, startOfWeek, todayD, uid, sameDay } from '../util.js';
import { S, mutate } from '../store.js';
import { ui, icon, sheet, field, toast, confirmSheet } from '../ui.js';
import { planDay, bestLog, habitState, cycleHabit, dayForWeekday } from '../data.js';
import { startTimer, stopTimer, timerRunning, timerLeft, timerTotal, timerSubscribe } from '../timer.js';
import { shareText, openUrl } from '../native.js';
import { communityList, publishItem } from './community.js';

export const wui = { dayId: null, rest: 90, hwk: 0 };

const inp = (v, ph = '', mode = 'decimal') => h('input', { inputmode: mode, value: v != null && v !== '' ? String(v) : '', placeholder: ph });

function timerCard() {
  const disp = h('div', { class: 'tdisp' });
  const bar = h('div', { class: 'bar' }, h('i', {}));
  const upd = () => {
    const run = timerRunning(); const l = timerLeft();
    disp.textContent = run ? String(Math.floor(l / 60)).padStart(1, '0') + ':' + String(l % 60).padStart(2, '0') : '0:00';
    bar.firstChild.style.width = run && timerTotal() ? ((timerTotal() - l) / timerTotal()) * 100 + '%' : '0%';
  };
  upd();
  const unsub = timerSubscribe(() => { if (!disp.isConnected) { unsub(); return; } upd(); });
  const opts = [30, 60, 90, 120, 180].map((s) => h('button', { class: 'chip' + (wui.rest === s ? ' on' : ''), onclick: () => { wui.rest = s; ui.render(); } }, s + 'ث'));
  return h('div', { class: 'card' },
    h('div', { class: 'between' }, h('h2', {}, '⏱️ مؤقت الراحة'), disp),
    bar,
    h('div', { class: 'chips', style: { marginTop: '10px' } }, opts),
    h('div', { class: 'gap8', style: { marginTop: '10px' } },
      h('button', { class: 'btn primary grow', onclick: () => startTimer(wui.rest) }, 'ابدأ ' + wui.rest + ' ثانية'),
      h('button', { class: 'btn', onclick: stopTimer }, 'إيقاف')));
}

function exSheet(day, ex) {
  const name = h('input', { value: ex ? ex.name : '', placeholder: 'مثال: بنش برس' });
  const sets = inp(ex ? ex.sets : '', '4', 'numeric'); const reps = inp(ex ? ex.reps : '', '10');
  const w = inp(ex ? ex.w : '', 'كجم'); const goal = inp(ex ? ex.goal : '', 'مثال: 100 كجم');
  sheet({
    title: ex ? 'تعديل التمرين' : 'تمرين جديد',
    body: h('div', {}, field('اسم التمرين', name),
      h('div', { class: 'g2' }, field('المجموعات', sets), field('التكرارات', reps), field('الوزن الحالي', w), field('الهدف', goal))),
    actions: [{ label: 'إلغاء' }, {
      label: 'حفظ', kind: 'primary',
      onClick: () => {
        if (!name.value.trim()) return false;
        mutate(() => {
          const d = planDay(day.id); if (!d) return;
          const v = { name: name.value.trim(), sets: sets.value.trim(), reps: reps.value.trim(), w: w.value.trim(), goal: goal.value.trim() };
          if (ex) { const t = d.ex.find((q) => q.id === ex.id); if (t) Object.assign(t, v); } else d.ex.push({ id: uid(), done: false, log: [], ...v });
        });
      },
    }],
  });
}

function logSheet(day, ex) {
  const w = inp(ex.w, 'كجم'); const r = inp(ex.reps, 'تكرار', 'numeric');
  const hist = (ex.log || []).slice(-5).reverse();
  sheet({
    title: 'سجّل أداءك · ' + ex.name,
    body: h('div', {}, h('div', { class: 'g2' }, field('الوزن (كجم)', w), field('التكرارات', r)),
      hist.length ? h('div', { class: 'hint' }, 'آخر مرات: ' + hist.map((x) => f1(x.w) + '×' + x.r).join(' · ')) : null),
    actions: [{ label: 'إلغاء' }, {
      label: 'حفظ', kind: 'primary',
      onClick: () => {
        const W = num(w.value); const R = num(r.value);
        if (!W || !R) return false;
        const prev = bestLog(ex);
        const isPR = !prev || W > prev.w || (W === prev.w && R > prev.r);
        mutate(() => {
          const t = planDay(day.id).ex.find((q) => q.id === ex.id);
          t.log = t.log || []; t.log.push({ d: dkey(todayD()), w: W, r: R }); t.w = String(W); t.reps = String(R);
        });
        toast(isPR && prev ? '🏆 رقم قياسي جديد!' : 'تم حفظ الأداء ✅');
      },
    }],
  });
}

function openWorkoutCommunity() {
  sheet({ title: '🌍 تمارين المجتمع', body: communityList('workout', {
    summary: (p) => (p.ex || []).length + ' تمارين', addLabel: 'أضفه لجدولي',
    onAdd: (p, t) => { mutate(() => { S.plan.push({ id: uid(), name: t, wd: [], video: p.video || '', ex: (p.ex || []).map((e) => ({ id: uid(), done: false, log: [], ...e })) }); }); toast('تمت إضافته كيوم جديد ✅'); },
  }) });
}

function daySettings(day) {
  const name = h('input', { value: day.name });
  const vid = h('input', { dir: 'ltr', value: day.video || '', placeholder: 'https://...' });
  const sel = new Set(day.wd || []);
  const pills = h('div', { class: 'wkpills' }, WD.map((n, i) => {
    const b = h('button', { class: 'pill' + (sel.has(i) ? ' on' : ''), onclick: () => { if (sel.has(i)) sel.delete(i); else sel.add(i); b.classList.toggle('on'); } }, n);
    return b;
  }));
  const code = h('textarea', { rows: 3, placeholder: 'الصق كود جدول هنا' });
  sheet({
    title: 'إعدادات اليوم',
    body: h('div', {}, field('اسم اليوم', name), field('رابط فيديو الجدول (تيك توك/يوتيوب)', vid), h('div', { class: 'hint' }, 'أيام الأسبوع لهذا التمرين:'), pills,
      h('div', { class: 'gap8', style: { marginTop: '14px' } },
        h('button', { class: 'btn sm', onclick: () => publishItem('workout', day.name, { ex: day.ex.map((e) => ({ name: e.name, sets: e.sets, reps: e.reps, w: e.w, goal: e.goal })), video: day.video || '' }) }, '🌍 انشر للمجتمع'),
        h('button', { class: 'btn sm', onclick: () => { const c = btoa(unescape(encodeURIComponent(JSON.stringify({ n: day.name, ex: day.ex.map((e) => ({ name: e.name, sets: e.sets, reps: e.reps, w: e.w, goal: e.goal })) })))); shareText('ehsibha:' + c, 'جدول تمرين ' + day.name); } }, icon('share', 16), ' شارك الجدول'),
        h('button', { class: 'btn sm danger', onclick: () => confirmSheet('حذف ' + day.name, 'يتحذف هذا اليوم وكل تمارينه.', 'حذف', () => { mutate(() => { S.plan = S.plan.filter((d) => d.id !== day.id); }); wui.dayId = null; }) }, icon('trash', 16), ' حذف')),
      field('استيراد جدول من كود', code)),
    actions: [{ label: 'إلغاء' }, {
      label: 'حفظ', kind: 'primary',
      onClick: () => {
        const c = code.value.trim();
        if (c) {
          try {
            const o = JSON.parse(decodeURIComponent(escape(atob(c.replace(/^(ehsibha|hazm):/, '')))));
            mutate(() => { const d = planDay(day.id); d.name = o.n || d.name; d.ex = (o.ex || []).map((e) => ({ id: uid(), done: false, log: [], ...e })); });
            toast('تم استيراد الجدول ✅'); return;
          } catch (e) { toast('الكود غير صحيح'); return false; }
        }
        mutate(() => { const d = planDay(day.id); d.name = name.value.trim() || d.name; d.video = /^https?:\/\//i.test(vid.value.trim()) ? vid.value.trim() : ''; d.wd = [...sel].sort(); });
      },
    }],
  });
}

function habitGrid() {
  const start = addDays(startOfWeek(todayD()), wui.hwk * 7);
  const g = h('div', { class: 'card' }, h('div', { class: 'between' }, h('h2', {}, '📅 العادات الأسبوعية'),
    h('div', { class: 'gap8' }, h('button', { class: 'iconbtn sm', 'aria-label': 'السابق', onclick: () => { wui.hwk--; ui.render(); } }, icon('chevR', 16)),
      h('button', { class: 'iconbtn sm', 'aria-label': 'التالي', onclick: () => { wui.hwk++; ui.render(); } }, icon('chevL', 16)))));
  S.habits.forEach((hb) => {
    const row = h('div', { class: 'hg' });
    for (let i = 0; i < 7; i++) {
      const d = addDays(start, i); const s = habitState(hb.id, dkey(d));
      row.append(h('button', { class: 'hc ' + s + (sameDay(d, todayD()) ? ' today' : ''), 'aria-label': WD[i], onclick: () => cycleHabit(hb.id, dkey(d)) }, h('small', {}, WS[i]), s === 'yes' ? '✅' : s === 'no' ? '❌' : '·'));
    }
    g.append(h('div', { style: { marginTop: '12px' } }, h('div', { class: 'mute small' }, hb.name), row));
  });
  return g;
}

export function workout() {
  const root = h('div', { class: 'screen' });
  if (!wui.dayId || !planDay(wui.dayId)) {
    const td = dayForWeekday(new Date().getDay());
    wui.dayId = (td || S.plan[0] || {}).id || null;
  }
  const day = planDay(wui.dayId);
  root.append(timerCard());
  root.append(h('div', { class: 'chips' },
    S.plan.map((d) => h('button', { class: 'chip' + (d.id === wui.dayId ? ' on' : ''), onclick: () => { wui.dayId = d.id; ui.render(); } }, d.name)),
    h('button', { class: 'chip', onclick: () => { const id = uid(); mutate(() => { S.plan.push({ id, name: 'يوم ' + (S.plan.length + 1), wd: [], ex: [] }); }); wui.dayId = id; ui.render(); } }, '+ يوم'),
    h('button', { class: 'chip', onclick: openWorkoutCommunity }, '🌍 المجتمع')));

  if (day) {
    root.append(h('div', { class: 'between', style: { marginTop: '14px' } },
      h('div', {}, h('h2', { style: { margin: 0, fontSize: '19px' } }, '🏋️ ' + day.name),
        h('div', { class: 'mute small' }, (day.wd || []).length ? (day.wd || []).map((i) => WD[i]).join('، ') : 'ما حددت أيام')),
      h('div', { class: 'gap8' },
        h('button', { class: 'iconbtn', 'aria-label': 'إعدادات اليوم', onclick: () => daySettings(day) }, icon('gear', 20)),
        h('button', { class: 'btn primary', onclick: () => exSheet(day) }, '+ تمرين'))));
    if (day.video) root.append(h('button', { class: 'btn block', style: { marginTop: '10px' }, onclick: () => openUrl(day.video) }, icon('play', 18), 'شاهد فيديو الجدول'));
    if (!day.ex.length) root.append(h('div', { class: 'empty' }, 'أضف أول تمرين لهذا اليوم'));
    day.ex.forEach((e, i) => {
      const b = bestLog(e);
      root.append(h('div', { class: 'ex' + (e.done ? ' done' : '') },
        h('div', { class: 'between' },
          h('div', { class: 'grow' }, h('div', { class: 't' }, e.name),
            h('div', { class: 's' }, [e.sets && e.sets + ' مجموعات', e.reps && e.reps + ' تكرار', e.w && e.w + ' كجم'].filter(Boolean).join(' · ')),
            e.goal ? h('div', { class: 's' }, '🎯 ' + e.goal) : null,
            b ? h('div', { class: 's' }, '🏆 أفضل: ' + f1(b.w) + '×' + b.r) : null),
          h('button', { class: 'hbtn ' + (e.done ? 'yes' : ''), 'aria-label': 'تم', onclick: () => mutate(() => { planDay(day.id).ex[i].done = !e.done; }) }, e.done ? '✅' : '·')),
        h('div', { class: 'gap8', style: { marginTop: '10px' } },
          h('button', { class: 'btn sm', onclick: () => logSheet(day, e) }, icon('log', 16), ' سجّل'),
          h('button', { class: 'iconbtn sm', 'aria-label': 'تعديل', onclick: () => exSheet(day, e) }, icon('edit', 16)),
          h('button', { class: 'iconbtn sm', 'aria-label': 'فوق', disabled: i === 0, onclick: () => mutate(() => { const a = planDay(day.id).ex; [a[i - 1], a[i]] = [a[i], a[i - 1]]; }) }, icon('up', 16)),
          h('button', { class: 'iconbtn sm', 'aria-label': 'تحت', disabled: i === day.ex.length - 1, onclick: () => mutate(() => { const a = planDay(day.id).ex; [a[i + 1], a[i]] = [a[i], a[i + 1]]; }) }, icon('down', 16)),
          h('button', { class: 'iconbtn sm bad', 'aria-label': 'حذف', onclick: () => confirmSheet('حذف التمرين', e.name, 'حذف', () => { mutate(() => { planDay(day.id).ex.splice(i, 1); }); }) }, icon('trash', 16)))));
    });
  } else {
    root.append(h('div', { class: 'empty' }, 'ما فيه أيام تمرين. اضغط "+ يوم".'));
  }
  root.append(habitGrid());
  return root;
}
