// HUD updaters (DOM, no React).
const $ = (id) => document.getElementById(id);

let lastToastId = 0;

export const HUD = {
  setMoney(n) { $('money').textContent = formatMoney(n); $('balance').textContent = formatMoney(n); },
  setSpeed(kmh) { $('speed').textContent = Math.round(kmh); },
  setRpm(rpm01) { $('rpm-bar').style.width = `${Math.min(100, rpm01 * 100)}%`; },
  setGear(g) { $('gear').textContent = g; },
  setTintPct(p) { $('tint-pct').textContent = p; },
  setTime(label) { document.querySelector('.hud-time').textContent = label; },
  setRadio(name, track) {
    $('radio-name').textContent = name;
    $('radio-track').textContent = track;
  },
  showWarning(show) {
    $('dpc-warning').classList.toggle('hidden', !show);
  },
  shake(intensity) {
    const el = $('bass-shake');
    el.classList.add('hit');
    el.style.boxShadow = `inset 0 0 ${60 + intensity * 80}px rgba(255,45,160,${0.4 + intensity * 0.4})`;
    setTimeout(() => el.classList.remove('hit'), 90);
  },
  setSubVisible(visible) {
    $('subwoofer-overlay').classList.toggle('hidden', !visible);
  },
  pulseSub(s) {
    const el = $('sub-pulse');
    el.style.transform = `scale(${1 - 0.18 * s})`;
  },
  toast(msg, ms = 2400) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    const id = ++lastToastId;
    setTimeout(() => { if (id === lastToastId) el.classList.remove('show'); }, ms);
  },
  setGaragePinVisible(v) { $('garage-pin').classList.toggle('hidden', !v); },
  setLoaderHidden() {
    const ld = document.getElementById('loader');
    ld.classList.add('fade');
    setTimeout(() => ld.classList.add('hidden'), 700);
    document.getElementById('hud').classList.remove('hidden');
  },
};

function formatMoney(n) {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
