import { h } from './util.js';
import { sheet } from './ui.js';

// يعرض صفحة الخصوصية المرفقة (legal/privacy.html) داخل التطبيق.
export async function showLegal(kind) {
  const body = h('div', { class: 'legal mute small', style: { lineHeight: '1.9' } }, 'جاري التحميل...');
  sheet({ title: 'سياسة الخصوصية', body });
  try {
    const r = await fetch('legal/' + kind + '.html');
    const t = await r.text();
    const doc = new DOMParser().parseFromString(t, 'text/html');
    const main = doc.querySelector('main');
    body.replaceChildren();
    body.innerHTML = main ? main.innerHTML : '';
  } catch (e) {
    body.textContent = 'تعذر تحميل الصفحة.';
  }
}
