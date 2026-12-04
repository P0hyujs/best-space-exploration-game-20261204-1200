// Farlight Survey — keyboard and mouse input.
// One job: turn key presses and clicks into the small input object stepWorld
// consumes, and translate a screen click into a world position for targeting.

/** Fresh input state: nothing pressed, no autopilot, no click pending. */
export function createInput() {
  return {
    thrust: false,
    turn: 0,
    scan: false,
    harvest: false,
    autopilot: false,
    click: null, // {x, y} in screen pixels, consumed by main.js
  };
}

const KEYMAP = {
  KeyW: 'thrust',
  ArrowUp: 'thrust',
  KeyA: 'turnLeft',
  ArrowLeft: 'turnLeft',
  KeyD: 'turnRight',
  ArrowRight: 'turnRight',
  Space: 'scan',
  KeyE: 'harvest',
  KeyS: 'brake',
};

/** Bind keydown/keyup on the window; returns an unbind function. */
export function bindKeyboard(input, onAction) {
  const keys = new Set();
  function applyKeys() {
    input.thrust = keys.has('thrust');
    input.scan = keys.has('scan');
    input.harvest = keys.has('harvest');
    input.turn = (keys.has('turnRight') ? 1 : 0) - (keys.has('turnLeft') ? 1 : 0);
    if (keys.has('brake')) input.turn = 0;
  }
  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (action === undefined) return;
    event.preventDefault();
    if (action === 'brake') {
      keys.add('brake');
      onAction('brake');
      return;
    }
    if (!event.repeat) keys.add(action);
    applyKeys();
  }
  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action === undefined) return;
    keys.delete(action);
    applyKeys();
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  return function unbindKeyboard() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };
}

/** Bind clicks on the canvas; the click lands in input.click for main.js. */
export function bindMouse(canvas, input) {
  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }
  canvas.addEventListener('click', onClick);
  return function unbindMouse() {
    canvas.removeEventListener('click', onClick);
  };
}

/** Convert a screen point to world coordinates through the camera. */
export function screenToWorld(point, camera) {
  return {
    x: camera.x + (point.x - camera.screenWidth / 2) / camera.zoom,
    y: camera.y + (point.y - camera.screenHeight / 2) / camera.zoom,
  };
}
