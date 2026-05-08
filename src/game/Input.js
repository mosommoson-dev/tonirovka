// Keyboard / pointer input. Single global instance.
const KEYS = new Set();
const ONCE = new Set();

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  KEYS.add(e.code);
  ONCE.add(e.code);
});
window.addEventListener('keyup', (e) => {
  KEYS.delete(e.code);
});
window.addEventListener('blur', () => {
  KEYS.clear();
});

export const Input = {
  isDown(code) { return KEYS.has(code); },
  consumePressed(code) {
    if (ONCE.has(code)) { ONCE.delete(code); return true; }
    return false;
  },
  axis(neg, pos) {
    return (KEYS.has(pos) ? 1 : 0) - (KEYS.has(neg) ? 1 : 0);
  },
};
