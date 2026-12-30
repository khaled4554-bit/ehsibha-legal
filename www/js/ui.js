import { em, h, WS, dkey, addDays, startOfWeek, sameDay, todayD } from './util.js';
import { ICONS } from './icons.js';
import { S } from './store.js';

// حالة الواجهة (ما تنحفظ)
export const ui = { tab: 'today', sel: todayD(), calMode: 'con', render: () => {} };

export const icon = (name, size = 22) =>
  h('span', { class: 'ic', html: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>` });

const layer = () => document.getElementById('layer');

export function sheet({ title, body, actions = [], locked = false, onClose } = {}) {
  const ov = h('div', { class: 'ov' });
  const box = h('div', { class: 'sheet', role: 'dialog' });
  let closed = false;
  const close = () => { if (closed) return; closed = true; ov.remove(); if (onClose) onClose(); };
  if (title) {
    box.append(h('div', { class: 'sh-head' }, h('h3', {}, title),
      locked ? null : h('button', { class: 'iconbtn sm', onclick: close, 'aria-label': 'إغلاق' }, icon('x', 18))));
  }
  box.append(h('div', { class: 'sh-body' }, body));
  if (actions.length) {
    box.append(h('div', { class: 'sh-actions' }, actions.map((a) =>
      h('button', {
        class: 'btn ' + (a.kind || ''),
        onclick: async (e) => {
          const r = a.onClick ? await a.onClick(e) : undefined;
          if (r !== false && a.close !== false) close();
        },
      }, a.label))));
  }
  ov.append(box);
  if (!locked) ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  layer().append(ov);
  return { close, el: box };
}

export function confirmSheet(title, text, okLabel, onOk, danger = true) {
  return sheet({
    title, body: h('p', { class: 'mute' }, text),
    actions: [{ label: 'إلغاء' }, { label: okLabel, kind: danger ? 'danger' : 'primary', onClick: onOk }],
  });
}

export function toast(text, action) {
  const el = h('div', { class: 'toast' }, h('span', {}, text),
    action ? h('button', { onclick: () => { action.fn(); el.remove(); } }, action.label) : null);
  layer().append(el);
  setTimeout(() => el.remove(), action ? 6000 : 3200);
}

export function banner(text, ms = 10000) {
  const el = h('div', { class: 'alert', onclick: () => el.remove() }, text);
  layer().append(el);
  setTimeout(() => el.remove(), ms);
}

export function field(label, input) { return h('div', { class: 'field' }, h('label', {}, label), input); }

export function weekStrip() {
  const start = startOfWeek(ui.sel);
  const t = todayD();
  const shift = (n) => { ui.sel = addDays(ui.sel, n * 7); ui.render(); };
  const row = h('div', { class: 'week' });
  for (let i = 0; i < 7; i++) {
    const d = addDays(start, i);
    const has = (S.days[dkey(d)] || []).length > 0;
    row.append(h('button', {
      class: 'wd' + (sameDay(d, ui.sel) ? ' sel' : '') + (sameDay(d, t) ? ' today' : ''),
      onclick: () => { ui.sel = d; ui.render(); },
    }, h('span', {}, WS[i]), h('b', {}, String(d.getDate())), has ? h('i', { class: 'dot' }) : null));
  }
  const label = sameDay(startOfWeek(t), start) ? 'هذا الأسبوع' : (startOfWeek(t) > start ? 'أسبوع سابق' : 'أسبوع قادم');
  return h('div', {},
    h('div', { class: 'wk-nav' },
      h('button', { onclick: () => shift(-1) }, icon('chevR', 16), 'السابق'),
      h('span', {}, label),
      h('button', { onclick: () => shift(1) }, 'التالي', icon('chevL', 16))),
    row);
}

export function ring(value, goal, color, size = 132, stroke = 12) {
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  const pct = goal > 0 ? Math.max(0, Math.min(1, value / goal)) : 0;
  return h('span', {
    html: `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--chip)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}"/></svg>`,
  });
}

export function setTheme() {
  em.on = !!(S && S.settings && S.settings.emoji);
  const t = S && S.settings ? S.settings.theme : 'auto';
  const root = document.documentElement;
  if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
}

// عداد نصف دائري
export function gauge(value, goal, color = 'var(--kcal)') {
  const R = 100; const L = Math.PI * R; const pct = goal > 0 ? Math.max(0, Math.min(1, value / goal)) : 0;
  return h('span', { html: `<svg viewBox="0 0 240 130" aria-hidden="true"><path d="M20 120 A100 100 0 0 1 220 120" fill="none" stroke="var(--chip)" stroke-width="18" stroke-linecap="round"/><path d="M20 120 A100 100 0 0 1 220 120" fill="none" stroke="${color}" stroke-width="18" stroke-linecap="round" stroke-dasharray="${L}" stroke-dashoffset="${L * (1 - pct)}"/></svg>` });
}

// احتفال بسيط عند تحقيق هدف
export function celebrate(emoji = '🎉', msg) {
  const layerEl = document.getElementById('layer'); if (!layerEl) return;
  const set = [emoji, '🎉', '✨', emoji, '🎊'];
  for (let i = 0; i < 16; i++) {
    const s = h('span', { class: 'confetti', style: { left: (30 + Math.random() * 40) + '%', '--dx': ((Math.random() - 0.5) * 260) + 'px', '--dy': (-80 - Math.random() * 200) + 'px', '--r': ((Math.random() - 0.5) * 360) + 'deg', animationDelay: (Math.random() * 0.2) + 's' } }, set[i % set.length]);
    layerEl.append(s); setTimeout(() => s.remove(), 1800);
  }
  if (msg) toast(msg);
  try { if (navigator.vibrate) navigator.vibrate(30); } catch (e) { /* ignore */ }
}
