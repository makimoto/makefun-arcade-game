// Keyboard and pointer input. Exposes a plain state object: pointer position
// in canvas coordinates, a firing flag, a latched dash flag (consumed by the
// player update), and a movement() reader over the held-key set. Start /
// pause / restart decisions are delegated to the callbacks from main.js.
const WATCHED = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
  'Space', 'ShiftLeft', 'ShiftRight', 'Enter', 'KeyP', 'Escape', 'KeyM',
]);

export function bindInput(canvas, { key, click, gesture, blur }) {
  const held = new Set();
  const input = {
    x: 650, y: 310, firing: false, dash: false,
    movement() {
      return [
        Number(held.has('KeyD') || held.has('ArrowRight')) - Number(held.has('KeyA') || held.has('ArrowLeft')),
        Number(held.has('KeyS') || held.has('ArrowDown')) - Number(held.has('KeyW') || held.has('ArrowUp')),
      ];
    },
  };
  const point = event => {
    const bounds = canvas.getBoundingClientRect();
    input.x = (event.clientX - bounds.left) * canvas.width / bounds.width;
    input.y = (event.clientY - bounds.top) * canvas.height / bounds.height;
  };
  window.addEventListener('keydown', event => {
    if (!WATCHED.has(event.code)) return;
    event.preventDefault();
    held.add(event.code);
    if (event.repeat) return;
    gesture();
    if (event.code === 'Space' || event.code.startsWith('Shift')) input.dash = true;
    key(event.code);
  });
  window.addEventListener('keyup', event => held.delete(event.code));
  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    gesture();
    point(event);
    input.firing = !click();
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic or already-released pointers have nothing to capture.
    }
  });
  const stopFiring = () => { input.firing = false; };
  canvas.addEventListener('pointerup', stopFiring);
  canvas.addEventListener('lostpointercapture', stopFiring);
  window.addEventListener('blur', () => {
    held.clear();
    input.dash = false;
    stopFiring();
    blur();
  });
  return input;
}
