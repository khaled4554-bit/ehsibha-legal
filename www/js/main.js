import { h, $, dateLabel, em } from './util.js';
import { CONFIG } from './config.js';
import * as Store from './store.js';
import * as Ent from './ent.js';
import { ui, icon, sheet, setTheme } from './ui.js';
import { showPaywall, hidePaywall, paywallOpen } from './paywall.js';
import { today } from './screens/today.js';
import { food } from './screens/food.js';
import { workout } from './screens/workout.js';
import { tables } from './screens/tables.js';
import { progress } from './screens/progress.js';
import { me } from './screens/me.js';
import { openSettings } from './screens/settings.js';
import * as Acc from './account.js';
import { avatarEl } from './screens/account.js';

const TABS = [
  { id: 'today', em: '🏠', label: 'اليوم', ic: 'home', fn: today },
  { id: 'food', em: '🍽️', label: 'الأكل', ic: 'food', fn: food },
  { id: 'workout', em: '🏋️', label: 'التمرين', ic: 'dumbbell', fn: workout },
  { id: 'tables', em: '📋', label: 'جداولي', ic: 'grid', fn: tables },
  { id: 'progress', em: '📈', label: 'التقدم', ic: 'chart', fn: progress },
  { id: 'me', em: '👤', label: 'حسابي', ic: 'user', fn: me },
];

function render() {
  const screen = $('#screen'); const top = $('#top'); const tabs = $('#tabsIn');
  const y = screen.scrollTop;
  const t = TABS.find((x) => x.id === ui.tab) || TABS[0];
  top.replaceChildren(h('h1', {}, CONFIG.NAME, h('small', {}, ' ' + dateLabel(ui.sel))),
    h('div', { class: 'gap8' }, h('button', { class: 'iconbtn', 'aria-label': 'الإعدادات', onclick: openSettings }, icon('gear', 22)),
      h('button', { 'aria-label': 'ملفي', style: { background: 'none', border: 0, padding: 0 }, onclick: () => import('./screens/account.js').then((x) => x.openAccount()) }, avatarEl())));
  try { screen.replaceChildren(t.fn()); } catch (e) { console.error(e); screen.textContent = 'صار خطأ. أعد فتح التطبيق.'; }
  tabs.replaceChildren(...TABS.map((x) => h('button', { class: 'tab' + (x.id === ui.tab ? ' on' : ''), onclick: () => { ui.tab = x.id; render(); screen.scrollTop = 0; screen.classList.remove('enter'); void screen.offsetWidth; screen.classList.add('enter'); } }, em.on ? h('span', { class: 'tem' }, x.em) : icon(x.ic, 24), h('span', {}, x.label))));
  screen.scrollTop = y;
  enforce();
}
ui.render = render;

function enforce() {
  if (Ent.status().state === 'expired') { if (!paywallOpen()) showPaywall({ locked: true }); }
  else if (paywallOpen() && Ent.status().state === 'active') hidePaywall();
}

function welcome() {
  sheet({
    title: 'أهلاً في ' + CONFIG.NAME + ' 👋',
    body: h('div', {}, h('p', {}, 'سعراتك وتمارينك ووزنك وماءك في مكان واحد.'),
      h('p', { class: 'mute' }, 'عندك ' + CONFIG.TRIAL_DAYS + ' أيام تجربة مجانية بكل المميزات. بياناتك محفوظة على جهازك.'),
      h('p', { class: 'mute', style: { fontSize: '12px' } }, 'تنبيه: كل الأرقام (السعرات والماكروز والأهداف) تقديرية وليست نصيحة طبية. استشر طبيباً أو أخصائي تغذية لحالتك.')),
    actions: [{ label: 'يلا نبدأ', kind: 'primary', onClick: () => Store.mutate((s) => { s.meta.onboarded = true; }) }],
    onClose: () => Store.mutate((s) => { s.meta.onboarded = true; }),
  });
}

async function boot() {
  await Store.load();
  await Ent.init();
  await Acc.init();
  setTheme();
  Store.subscribe(() => { render(); });
  Ent.subscribe(() => { render(); });
  Acc.subscribe(() => { render(); });
  render();
  if (!Store.S.meta.onboarded) welcome();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { Store.flush(); Ent.refresh(); enforce(); } });
  window.addEventListener('pagehide', Store.flush);
  setInterval(enforce, 60000);
}
boot();
