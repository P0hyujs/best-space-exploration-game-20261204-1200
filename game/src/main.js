// Farlight Survey — entry point and game loop.
// One job: wire the world, the renderer, the HUD and the input together, run
// the frame loop, and stage a screenshot scene when the URL asks for one.

import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { seedFromUrl } from './random.js';
import {
  EVENT_COMPLETE,
  EVENT_DISCOVERED,
  EVENT_HARVESTED,
  EVENT_OVER,
  EVENT_SCANNED,
  SCREEN_COMPLETE,
  SCREEN_OVER,
  SCREEN_PLAY,
  SCREEN_TITLE,
  allBodies,
  createWorld,
  distanceBetween,
  resetWorld,
  stepWorld,
} from './world.js';
import { bindKeyboard, bindMouse, createInput, screenToWorld } from './input.js';
import { createCamera, drawWorld, followShip } from './render.js';
import { playEventSound, playScanTick, unlockAudio } from './audio.js';
import { createHud, updateHud } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const world = createWorld(seedFromUrl());
const camera = createCamera();
const input = createInput();
const hud = createHud();
camera.x = world.ship.x;
camera.y = world.ship.y;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  stageShot(shotName, world);
  camera.x = world.ship.x;
  camera.y = world.ship.y;
  drawWorld(ctx, world, camera, world.elapsed);
  updateHud(hud, world);
} else {
  bindKeyboard(input, onActionKey);
  bindMouse(canvas, input);
  window.addEventListener('pointerdown', unlockAudio, { once: true });
  window.addEventListener('keydown', unlockAudio, { once: true });
  requestAnimationFrame(frame);
}

/** Keys that act once per press instead of while held. */
function onActionKey(action) {
  if (action === 'brake') {
    world.ship.vx *= 0.55;
    world.ship.vy *= 0.55;
  }
}

window.addEventListener('keydown', (event) => {
  if (event.code === 'Enter' && world.screen === SCREEN_TITLE) {
    world.screen = SCREEN_PLAY;
    world.log.length = 0;
  }
  if (event.code === 'KeyR' && (world.screen === SCREEN_OVER || world.screen === SCREEN_COMPLETE)) {
    resetWorld(world);
    camera.x = world.ship.x;
    camera.y = world.ship.y;
  }
});

let lastTime = performance.now();
let scanTickTimer = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  handleClickTarget();
  const events = stepWorld(world, input, dt);
  if (events) playEventSound(events, EVENT_SCANNED, EVENT_HARVESTED, EVENT_DISCOVERED, EVENT_COMPLETE, EVENT_OVER);
  if (world.scanning) {
    scanTickTimer += dt;
    if (scanTickTimer > 0.45) {
      scanTickTimer = 0;
      playScanTick();
    }
  }
  followShip(camera, world.ship, dt);
  drawWorld(ctx, world, camera, world.elapsed);
  updateHud(hud, world);
  requestAnimationFrame(frame);
}

/** A click picks a body (autopilot target) or starts / restarts the game. */
function handleClickTarget() {
  if (!input.click) return;
  const point = input.click;
  input.click = null;
  if (world.screen === SCREEN_TITLE) {
    world.screen = SCREEN_PLAY;
    return;
  }
  if (world.screen === SCREEN_OVER || world.screen === SCREEN_COMPLETE) {
    resetWorld(world);
    camera.x = world.ship.x;
    camera.y = world.ship.y;
    return;
  }
  const clicked = screenToWorld(point, camera);
  let best = null;
  let bestDistance = Infinity;
  for (const body of allBodies(world)) {
    const d = distanceBetween(clicked.x, clicked.y, body.x, body.y);
    if (d < body.radius + 60 && d < bestDistance) {
      best = body;
      bestDistance = d;
    }
  }
  if (best) {
    world.target = best;
    input.autopilot = true;
  }
}
