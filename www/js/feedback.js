// نموذج إرسال ملاحظة: النوع + النص (حد 1000). يُرسل للسيرفر إذا كان المستخدم مسجّل دخول، وإلا يفتح الإيميل.
import { h } from './util.js';
import { CONFIG } from './config.js';
import { sheet, toast } from './ui.js';
import * as Acc from './account.js';
import { openUrl } from './native.js';

const KINDS = [['bug', 'خلل'], ['idea', 'فكرة'], ['general', 'عام']];

export function openFeedback() {
  let kind = 'general';
  const ta = h('textarea', { rows: 6, maxlength: '1000', placeholder: 'اكتب ملاحظتك هنا...', style: { width: '100%', background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: '12px', padding: '12px', fontSize: '16px', lineHeight: '1.7' } });
  const cnt = h('div', { class: 'hint ltr', style: { textAlign: 'left' } }, '0/1000');
  ta.addEventListener('input', () => { cnt.textContent = ta.value.length + '/1000'; });
  const kinds = h('div', { class: 'seg' });
  const drawKinds = () => kinds.replaceChildren(...KINDS.map(([k, t]) => h('button', { type: 'button', class: kind === k ? 'on' : '', onclick: () => { kind = k; drawKinds(); } }, t)));
  drawKinds();
  sheet({
    title: 'أرسل ملاحظة',
    body: h('div', {}, h('div', { class: 'hint', style: { marginTop: 0 } }, 'خلل، فكرة، أو أي شي يخطر لك. نقرأ كل الملاحظات.'), kinds, h('div', { style: { marginTop: '12px' } }, ta, cnt)),
    actions: [{ label: 'إلغاء' }, {
      label: 'إرسال', kind: 'primary',
      onClick: async () => {
        const text = ta.value.trim();
        if (!text) { toast('اكتب ملاحظتك أول'); return false; }
        if (Acc.enabled() && Acc.signedIn()) {
          const r = await Acc.sendFeedback(kind, text);
          if (r.ok) { toast('وصلتنا ملاحظتك، شكراً'); return; }
          toast(r.msg || 'ما انرسلت، حاول مرة ثانية'); return false;
        }
        const label = KINDS.find((x) => x[0] === kind)[1];
        openUrl('mailto:' + CONFIG.SUPPORT_EMAIL + '?subject=' + encodeURIComponent('ملاحظة (' + label + ') - ' + CONFIG.NAME + ' ' + CONFIG.VERSION) + '&body=' + encodeURIComponent(text));
      },
    }],
  });
}
