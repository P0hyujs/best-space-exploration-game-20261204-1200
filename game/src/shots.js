// Farlight Survey — staged screenshot scenes.
// One job: for ?shot=start|play|survey|end, run the real rules forward from a
// fresh world with a simple autopilot, so each screenshot is what a short game
// really looks like — and the same seed always gives the same frame.

import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, stepWorld } from './world.js';

const STEP = 1 / 60;
const START_SECONDS = 4;
const PLAY_SECONDS = 55;
const SURVEY_SECONDS = 240;
const END_LIMIT_SECONDS = 900;

/**
 * Fly the ship toward `target` with the autopilot, then hold SPACE to scan it
 * and E to harvest it. Returns true once the body is surveyed and harvested.
 */
function surveyBodyWithAutopilot(world, target, maxSeconds) {
  world.target = target;
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const input = { thrust: false, turn: 0, scan: false, harvest: false, autopilot: true };
    const distance = Math.hypot(target.x - world.ship.x, target.y - world.ship.y);
    const near = distance < 300 + target.radius;
    if (near && !target.scanned) input.scan = true;
    else if (near && target.scanned && !target.harvested) input.harvest = true;
    stepWorld(world, input, STEP);
    if (world.screen !== SCREEN_PLAY) return false;
    if (target.scanned && (target.harvested || target.resource === 'fuel')) return true;
  }
  return target.scanned;
}

/** Refuel at Brume, then fly on; used by the long survey scene. */
function refuelAtBrume(world) {
  const brume = world.planets.find((p) => p.id === 'brume');
  world.target = brume;
  for (let i = 0; i < 200 / STEP; i += 1) {
    stepWorld(world, { thrust: false, turn: 0, scan: false, harvest: false, autopilot: true }, STEP);
    if (world.screen !== SCREEN_PLAY) return;
    if (world.fuel > 92) return;
  }
}

/**
 * Stage the named scene on `world` and return the screen to draw over it.
 * Any other name stages the title screen.
 */
export function stageShot(name, world) {
  world.screen = SCREEN_PLAY;
  if (name === 'start') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      stepWorld(world, { thrust: false, turn: 0, scan: false, harvest: false, autopilot: false }, STEP);
    }
    world.screen = SCREEN_TITLE;
    return SCREEN_TITLE;
  }
  if (name === 'play') {
    // Fly to Thale, scan and harvest it, then head for Vireo: a busy mid-game
    // frame with a surveyed world, a live scan target and a full log.
    const thale = world.planets.find((p) => p.id === 'thale');
    surveyBodyWithAutopilot(world, thale, 60);
    const vireo = world.planets.find((p) => p.id === 'vireo');
    world.target = vireo;
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const input = { thrust: false, turn: 0, scan: false, harvest: false, autopilot: true };
      const distance = Math.hypot(vireo.x - world.ship.x, vireo.y - world.ship.y);
      if (distance < 300 + vireo.radius && !vireo.scanned) input.scan = true;
      stepWorld(world, input, STEP);
      if (world.screen !== SCREEN_PLAY) break;
      if (vireo.scanned) break;
    }
    return SCREEN_PLAY;
  }
  if (name === 'survey') {
    // A late-game frame: three worlds surveyed, the Derelict Ark revealed by
    // Thale's scan, a refuel stop at Brume, and the ship en route to Nyx.
    const order = ['ember', 'thale', 'vireo'];
    for (const id of order) {
      const planet = world.planets.find((p) => p.id === id);
      surveyBodyWithAutopilot(world, planet, 90);
      if (world.screen !== SCREEN_PLAY) return SCREEN_PLAY;
      if (world.fuel < 35) refuelAtBrume(world);
    }
    const ark = world.anomalies.find((a) => a.id === 'ark');
    if (ark.revealed) surveyBodyWithAutopilot(world, ark, 90);
    const nyx = world.planets.find((p) => p.id === 'nyx');
    world.target = nyx;
    for (let i = 0; i < SURVEY_SECONDS / STEP; i += 1) {
      const input = { thrust: false, turn: 0, scan: false, harvest: false, autopilot: true };
      const distance = Math.hypot(nyx.x - world.ship.x, nyx.y - world.ship.y);
      // Arrive close with the scanner running: Nyx fills the frame, the ring
      // shows the scan answering, and the log behind it is already rich.
      if (distance < 320 + nyx.radius && !nyx.scanned) input.scan = true;
      stepWorld(world, input, STEP);
      if (world.screen !== SCREEN_PLAY) break;
      // Hold the frame until the scan is visibly under way.
      if (distance < 430 && nyx.scanProgress >= 0.6) break;
    }
    return SCREEN_PLAY;
  }
  if (name === 'end') {
    // A real game-over: two worlds surveyed and harvested, then a long, slow
    // leg to Nyx while the window runs out — a partial survey with a score.
    const ember = world.planets.find((p) => p.id === 'ember');
    surveyBodyWithAutopilot(world, ember, 90);
    const thale = world.planets.find((p) => p.id === 'thale');
    if (world.screen === SCREEN_PLAY) surveyBodyWithAutopilot(world, thale, 90);
    const nyx = world.planets.find((p) => p.id === 'nyx');
    world.target = nyx;
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      stepWorld(world, { thrust: false, turn: 0, scan: false, harvest: false, autopilot: true }, STEP);
      if (world.screen === SCREEN_OVER || world.screen === SCREEN_COMPLETE) break;
    }
    return world.screen;
  }
  return SCREEN_TITLE;
}
