// Farlight Survey — the world: state, physics, scanning, harvesting, discovery.
// One job: everything that is true about a run (ship, planets, resources, time,
// the discovery log) and every rule that changes it. It knows nothing about
// drawing or the DOM; render.js and hud.js read this state.

import {
  ANOMALIES,
  ANOMALY_REVEAL_RANGE,
  AUTOPILOT_ARRIVE_RANGE,
  CANVAS_WIDTH,
  FUEL_MAX,
  HARVEST_RANGE,
  HARVEST_SECONDS,
  MAX_SPEED,
  MISSION_SECONDS,
  PLANETS,
  SCAN_FUEL_COST,
  SCAN_RANGE,
  SCAN_SECONDS,
  SCOOP_RANGE,
  SCORE,
  SHIP_DRAG,
  STAR,
  STATION,
  STATION_DOCK_RANGE,
  SURVEY_EXTENSION_SECONDS,
  THRUST_ACCEL,
  THRUST_FUEL_PER_SECOND,
} from './config.js';
import { createSeededRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_COMPLETE = 'complete';
export const SCREEN_OVER = 'over';

export const EVENT_NONE = 0;
export const EVENT_SCANNED = 1;
export const EVENT_HARVESTED = 2;
export const EVENT_DISCOVERED = 4;
export const EVENT_COMPLETE = 8;
export const EVENT_OVER = 16;

/** A body the ship can scan and harvest: a planet or a hidden anomaly. */
function makeBody(def, angle) {
  return {
    id: def.id,
    name: def.name,
    kind: def.kind,
    orbitRadius: def.orbitRadius ?? null,
    radius: def.radius,
    orbitSpeed: def.orbitSpeed ?? 0,
    angle,
    x: def.x ?? 0,
    y: def.y ?? 0,
    colors: def.colors,
    resource: def.resource,
    resourceYield: def.resourceYield,
    blurb: def.blurb,
    surveyNote: def.surveyNote,
    revealsAnomaly: def.revealsAnomaly ?? null,
    revealed: def.revealedBy === undefined, // planets start visible; anomalies hidden
    revealedBy: def.revealedBy ?? null,
    scanned: false,
    harvested: false,
    scanProgress: 0,
    harvestProgress: 0,
  };
}

/** Build the starfield: fixed stars plus a few dim nebula blobs. */
function buildStarfield(random) {
  const stars = [];
  for (let i = 0; i < 1800; i += 1) {
    stars.push({
      x: (random() - 0.5) * 9000,
      y: (random() - 0.5) * 9000,
      size: 0.8 + random() * 2.0,
      twinkle: random() * Math.PI * 2,
      warm: random() < 0.25,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 14; i += 1) {
    nebulae.push({
      x: (random() - 0.5) * 8000,
      y: (random() - 0.5) * 8000,
      radius: 500 + random() * 900,
      hue: random() < 0.5 ? '80,60,160' : '30,90,140',
      alpha: 0.05 + random() * 0.05,
    });
  }
  return { stars, nebulae };
}

/** A fresh run: ship docked at Beaconhome, full tanks, the clock running. */
export function createWorld(seed) {
  const random = createSeededRandom(seed);
  const planets = PLANETS.map((def) => makeBody(def, def.startAngle));
  const anomalies = ANOMALIES.map((def) => makeBody(def, 0));
  const stationAngle = STATION.startAngle;
  const world = {
    seed,
    starfield: buildStarfield(random),
    planets,
    anomalies,
    station: {
      name: STATION.name,
      orbitRadius: STATION.orbitRadius,
      radius: STATION.radius,
      angle: stationAngle,
      x: 0,
      y: 0,
    },
    ship: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      thrusting: false,
      trail: [],
    },
    fuel: FUEL_MAX,
    ore: 0,
    samples: 0,
    relics: 0,
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    log: [],
    screen: SCREEN_TITLE,
    target: null, // body the autopilot (or the player) is flying to
    scanning: null,
    harvesting: null,
    scooping: false,
    docked: true,
    score: 0,
    surveyedCount: 0,
    discoveredCount: 0,
    message: '',
    messageTimer: 0,
  };
  updateBodyPositions(world, 0);
  placeShipAtStation(world);
  addLog(world, 'Survey charter opened. 6 worlds, 3 hidden sites. File the report at Beaconhome before the window closes.');
  addLog(world, 'Beaconhome docked. Tanks full. Thrust with W, steer with A/D, scan with SPACE.');
  return world;
}

/** Park the ship beside Beaconhome station, matching its orbital drift. */
export function placeShipAtStation(world) {
  const s = world.station;
  world.ship.x = s.x + 60;
  world.ship.y = s.y + 40;
  world.ship.vx = 0;
  world.ship.vy = 0;
}

/** Advance every orbiting body along its orbit by `dt` seconds. */
export function updateBodyPositions(world, dt) {
  for (const body of world.planets) {
    body.angle += body.orbitSpeed * dt;
    body.x = Math.cos(body.angle) * body.orbitRadius;
    body.y = Math.sin(body.angle) * body.orbitRadius;
  }
  const st = world.station;
  st.angle += STATION.orbitSpeed * dt;
  st.x = Math.cos(st.angle) * st.orbitRadius;
  st.y = Math.sin(st.angle) * st.orbitRadius;
}

/** All scannable bodies, visible ones first in orbit order. */
export function allBodies(world) {
  return [...world.planets, ...world.anomalies.filter((a) => a.revealed)];
}

/** The nearest visible body to the ship, and its distance. */
export function nearestBody(world) {
  let best = null;
  let bestDistance = Infinity;
  for (const body of allBodies(world)) {
    const d = distanceBetween(world.ship.x, world.ship.y, body.x, body.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = body;
    }
  }
  return { body: best, distance: bestDistance };
}

export function distanceBetween(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

/** Append a timestamped line to the discovery log (newest last, capped). */
export function addLog(world, text) {
  const clock = formatClock(world.timeLeft);
  world.log.push({ time: clock, text });
  if (world.log.length > 9) world.log.shift();
}

/** Flash a short hint line above the log. */
export function flashMessage(world, text) {
  world.message = text;
  world.messageTimer = 3.5;
}

/** Mission clock as T-MM:SS. */
export function formatClock(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(left / 60);
  const secs = left % 60;
  return `T-${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Current score: cargo value + survey bonuses + leftover time on filing. */
export function computeScore(world) {
  return (
    world.ore * SCORE.ore +
    world.samples * SCORE.sample +
    world.relics * SCORE.relic +
    world.surveyedCount * SCORE.surveyBonus
  );
}

/** Reveal a hidden anomaly and announce it in the log. */
function revealAnomaly(world, anomalyId, reason) {
  const anomaly = world.anomalies.find((a) => a.id === anomalyId);
  if (!anomaly || anomaly.revealed) return;
  anomaly.revealed = true;
  world.discoveredCount += 1;
  addLog(world, `NEW SITE: ${anomaly.name} — ${anomaly.blurb} (${reason})`);
  flashMessage(world, `New site charted: ${anomaly.name}`);
}

/** Finish a scan: mark the body surveyed, grant its find, maybe reveal a site. */
function finishScan(world, body) {
  body.scanned = true;
  body.scanProgress = 0;
  world.scanning = null;
  world.surveyedCount += 1;
  world.timeLeft += SURVEY_EXTENSION_SECONDS;
  addLog(world, body.surveyNote);
  addLog(world, `Charter extended +${SURVEY_EXTENSION_SECONDS}s for a full survey.`);
  if (body.revealsAnomaly) revealAnomaly(world, body.revealsAnomaly, `found by scanning ${body.name}`);
  return EVENT_SCANNED;
}

/** Finish a harvest: move the body's resource into the cargo hold. */
function finishHarvest(world, body) {
  body.harvested = true;
  body.harvestProgress = 0;
  world.harvesting = null;
  const yieldText = describeYield(body);
  if (body.resource === 'ore') world.ore += body.resourceYield;
  if (body.resource === 'samples') world.samples += body.resourceYield;
  if (body.resource === 'relics') world.relics += body.resourceYield;
  if (body.resource === 'fuel') world.fuel = FUEL_MAX;
  addLog(world, `Harvested ${body.name}: ${yieldText}.`);
  return EVENT_HARVESTED;
}

function describeYield(body) {
  if (body.resource === 'fuel') return 'tanks refilled to full';
  if (body.resource === 'ore') return `${body.resourceYield} ore`;
  if (body.resource === 'samples') return `${body.resourceYield} sample vials`;
  return `${body.resourceYield} relic fragments`;
}

/** Turn the ship toward a direction vector; thrust only when roughly aligned. */
function steerToward(ship, dx, dy, allowThrust) {
  const wanted = Math.atan2(dy, dx);
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  return { thrust: allowThrust && Math.abs(diff) < 0.6, turn };
}

/**
 * Steer toward the autopilot target: cruise at speed, brake in time to stop
 * beside it, then hover — so the ship can actually scan and harvest instead
 * of flashing past.
 */
function autopilotSteer(world, dt) {
  const target = world.target;
  if (!target) return { thrust: false, turn: 0 };
  const ship = world.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distance = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (distance < 150 && speed < 40) return { thrust: false, turn: 0 };
  // Too fast to stop beside the target: retro-burn against the velocity.
  const stopDistance = (speed * speed) / (2 * THRUST_ACCEL * 0.9);
  if (speed > 60 && distance < stopDistance + 140) {
    return steerToward(ship, -ship.vx, -ship.vy, true);
  }
  // Coast at cruise speed on a long leg instead of burning fuel flat out.
  if (speed > MAX_SPEED * 0.85 && distance > 900) return steerToward(ship, dx, dy, false);
  return steerToward(ship, dx, dy, true);
}

/**
 * Advance the world one step. `input` carries thrust/turn/scan/harvest flags and
 * the autopilot request; returns a bitmask of events for sound and HUD.
 */
export function stepWorld(world, input, dt) {
  let events = EVENT_NONE;
  if (world.screen !== SCREEN_PLAY) return events;
  world.elapsed += dt;
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    return endRun(world, false);
  }
  updateBodyPositions(world, dt);

  const ship = world.ship;
  let thrust = input.thrust;
  let turn = input.turn;
  if (input.autopilot && world.target) {
    const steer = autopilotSteer(world, dt);
    thrust = steer.thrust;
    turn = steer.turn;
  }
  if (turn !== 0) ship.angle += turn * 3.4 * dt;
  ship.thrusting = false;
  if (thrust && world.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * THRUST_ACCEL * dt;
    ship.vy += Math.sin(ship.angle) * THRUST_ACCEL * dt;
    world.fuel = Math.max(0, world.fuel - THRUST_FUEL_PER_SECOND * dt);
    ship.thrusting = true;
  }
  const drag = Math.max(0, 1 - SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.trail.push({ x: ship.x, y: ship.y, life: 0.9 });
  if (ship.trail.length > 60) ship.trail.shift();
  for (const dot of ship.trail) dot.life -= dt;
  ship.trail = ship.trail.filter((dot) => dot.life > 0);

  // Stranded: out of fuel, barely moving, far from any refill.
  const nearStation = distanceBetween(ship.x, ship.y, world.station.x, world.station.y) < STATION_DOCK_RANGE;
  const brume = world.planets.find((p) => p.id === 'brume');
  const nearBrume = distanceBetween(ship.x, ship.y, brume.x, brume.y) < SCOOP_RANGE;
  world.docked = nearStation;
  if (world.fuel <= 0 && speed < 12 && !nearStation && !nearBrume) {
    return endRun(world, false, 'Out of fuel — adrift in the dark.');
  }

  // Refuel: docked at Beaconhome, or scooping Brume's cloud tops.
  world.scooping = false;
  if (nearStation && world.fuel < FUEL_MAX) {
    world.fuel = Math.min(FUEL_MAX, world.fuel + 14 * dt);
    world.scooping = true;
  }
  if (nearBrume && world.fuel < FUEL_MAX) {
    world.fuel = Math.min(FUEL_MAX, world.fuel + 22 * dt);
    world.scooping = true;
  }

  // Flying close to a hidden anomaly reveals it.
  for (const anomaly of world.anomalies) {
    if (!anomaly.revealed && distanceBetween(ship.x, ship.y, anomaly.x, anomaly.y) < ANOMALY_REVEAL_RANGE) {
      revealAnomaly(world, anomaly.id, 'spotted on approach');
      events |= EVENT_DISCOVERED;
    }
  }

  // Scanning: hold SPACE near an unscanned body.
  const { body, distance } = nearestBody(world);
  if (input.scan && body && !body.scanned && distance < SCAN_RANGE + body.radius && !world.harvesting) {
    if (world.scanning !== body) {
      world.scanning = body;
      body.scanProgress = 0;
      if (world.fuel < SCAN_FUEL_COST) {
        flashMessage(world, 'Not enough fuel to run the scanner.');
        world.scanning = null;
      } else {
        world.fuel -= SCAN_FUEL_COST;
      }
    }
    if (world.scanning === body) {
      body.scanProgress += dt / SCAN_SECONDS;
      if (body.scanProgress >= 1) events |= finishScan(world, body);
    }
  } else if (world.scanning) {
    world.scanning.scanProgress = Math.max(0, world.scanning.scanProgress - dt * 0.5);
    world.scanning = null;
  }

  // Harvesting: hold E near a scanned, unharvested body.
  if (input.harvest && body && body.scanned && !body.harvested && distance < HARVEST_RANGE + body.radius && !world.scanning) {
    if (world.harvesting !== body) {
      world.harvesting = body;
      body.harvestProgress = 0;
    }
    body.harvestProgress += dt / HARVEST_SECONDS;
    if (body.harvestProgress >= 1) events |= finishHarvest(world, body);
  } else if (world.harvesting) {
    world.harvesting.harvestProgress = Math.max(0, world.harvesting.harvestProgress - dt * 0.5);
    world.harvesting = null;
  }

  // Filing the report: docked at Beaconhome with every world surveyed.
  const allSurveyed = world.planets.every((p) => p.scanned);
  if (nearStation && allSurveyed && world.screen === SCREEN_PLAY) {
    return endRun(world, true);
  }

  if (world.messageTimer > 0) world.messageTimer -= dt;
  world.score = computeScore(world);
  return events;
}

/** End the run: file the report (win) or run out of time/fuel (loss). */
function endRun(world, won, reason) {
  if (won) {
    world.score = computeScore(world) + Math.floor(world.timeLeft) * SCORE.timeBonusPerSecond;
    addLog(world, `REPORT FILED at Beaconhome. Final score ${world.score} — ${world.surveyedCount} worlds surveyed, ${world.discoveredCount} hidden sites found.`);
    world.screen = SCREEN_COMPLETE;
    return EVENT_COMPLETE;
  }
  world.score = computeScore(world);
  addLog(world, reason ?? 'Survey window closed. The charter ends here.');
  addLog(world, `Final score ${world.score} — ${world.surveyedCount} of 6 worlds surveyed.`);
  world.screen = SCREEN_OVER;
  return EVENT_OVER;
}

/** Restart a fresh run with the same seed. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  Object.assign(world, fresh);
}

/** Canvas size the game was designed for (the shots are taken at this size). */
export function canvasSize() {
  return { width: CANVAS_WIDTH, height: CANVAS_HEIGHT };
}
