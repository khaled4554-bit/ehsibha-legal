// مؤقت الراحة. داخل تطبيق iOS يجدول إشعاراً محلياً يوصلك حتى لو الشاشة مقفلة.
import { plugin } from './native.js';
import { banner } from './ui.js';

let endAt = 0; let tm = null; let total = 0;
const subs = new Set();
const NID = 7001;
const emit = () => subs.forEach((f) => { try { f(); } catch (e) { /* ignore */ } });

export const timerRunning = () => tm != null;
export const timerLeft = () => Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
export const timerTotal = () => total;
export const timerSubscribe = (f) => { subs.add(f); return () => subs.delete(f); };

async function schedule(sec) {
  const LN = plugin('LocalNotifications');
  if (!LN) return;
  try {
    let p = await LN.checkPermissions();
    if (p.display !== 'granted') p = await LN.requestPermissions();
    if (p.display !== 'granted') return;
    await LN.cancel({ notifications: [{ id: NID }] });
    await LN.schedule({ notifications: [{ id: NID, title: 'انتهت الراحة ⏱️', body: 'يلا للمجموعة الجاية 💪', schedule: { at: new Date(Date.now() + sec * 1000) } }] });
  } catch (e) { /* ignore */ }
}
async function cancelNotif() {
  const LN = plugin('LocalNotifications');
  if (LN) { try { await LN.cancel({ notifications: [{ id: NID }] }); } catch (e) { /* ignore */ } }
}

let actx = null;
function beep() {
  try { if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 400]); } catch (e) { /* ignore */ }
  try {
    const a = actx || new (window.AudioContext || window.webkitAudioContext)(); actx = a;
    if (a.resume) a.resume();
    [0, 0.35, 0.7].forEach((d, i) => {
      const o = a.createOscillator(); const g = a.createGain();
      o.connect(g); g.connect(a.destination); o.frequency.value = i === 2 ? 1175 : 880; g.gain.value = 0.25;
      o.start(a.currentTime + d); o.stop(a.currentTime + d + 0.22);
    });
  } catch (e) { /* ignore */ }
}

function tick() {
  if (Date.now() >= endAt && tm != null) {
    clearInterval(tm); tm = null;
    cancelNotif(); beep(); banner('⏱️ انتهت الراحة! يلا للمجموعة الجاية 💪');
  }
  emit();
}

export function startTimer(sec) {
  clearInterval(tm);
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.resume) actx.resume(); } catch (e) { /* ignore */ }
  total = sec; endAt = Date.now() + sec * 1000;
  tm = setInterval(tick, 250);
  schedule(sec); tick();
}
export function stopTimer() {
  clearInterval(tm); tm = null; endAt = 0; cancelNotif(); emit();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && tm != null) tick(); });
