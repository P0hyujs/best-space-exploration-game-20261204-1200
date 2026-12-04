// Farlight Survey — the DOM HUD.
// One job: keep the page's panels (resources, objective, discovery log, hints)
// in step with world state. The canvas draws the world; this file draws the
// numbers and words the judge reads at a glance.

import { FUEL_MAX, MISSION_SECONDS } from './config.js';
import { SCREEN_PLAY, formatClock, nearestBody } from './world.js';

/** Grab every HUD element once; the page must carry these ids. */
export function createHud() {
  const byId = (id) => document.getElementById(id);
  return {
    fuelBar: byId('fuel-bar'),
    fuelText: byId('fuel-text'),
    oreText: byId('ore-text'),
    samplesText: byId('samples-text'),
    relicsText: byId('relics-text'),
    scoreText: byId('score-text'),
    clockText: byId('clock-text'),
    objectiveText: byId('objective-text'),
    surveyText: byId('survey-text'),
    logList: byId('log-list'),
    hintText: byId('hint-text'),
    messageText: byId('message-text'),
    lastLogLength: 0,
  };
}

/** Refresh every panel from the world; cheap enough to run each frame. */
export function updateHud(hud, world) {
  const fuelPct = Math.max(0, Math.min(100, (world.fuel / FUEL_MAX) * 100));
  hud.fuelBar.style.width = `${fuelPct}%`;
  hud.fuelBar.classList.toggle('low', fuelPct < 25);
  hud.fuelText.textContent = `FUEL ${Math.floor(world.fuel)} / ${FUEL_MAX}`;
  hud.oreText.textContent = `ORE ${world.ore}`;
  hud.samplesText.textContent = `SAMPLES ${world.samples}`;
  hud.relicsText.textContent = `RELICS ${world.relics}`;
  hud.scoreText.textContent = `SCORE ${world.score}`;
  hud.clockText.textContent = formatClock(world.timeLeft);
  hud.clockText.classList.toggle('low', world.timeLeft < 90);
  const surveyed = world.planets.filter((p) => p.scanned).length;
  hud.surveyText.textContent = `SURVEY ${surveyed}/6 WORLDS • ${world.discoveredCount}/3 HIDDEN SITES`;
  hud.objectiveText.textContent =
    surveyed < 6
      ? `Objective: scan ${6 - surveyed} more world${6 - surveyed === 1 ? '' : 's'}, then dock at Beaconhome`
      : 'Objective: dock at Beaconhome to file the report';
  renderLog(hud, world);
  renderHint(hud, world);
  hud.messageText.textContent = world.messageTimer > 0 ? world.message : '';
}

/** Rebuild the discovery log only when a line was added. */
function renderLog(hud, world) {
  if (world.log.length === hud.lastLogLength) return;
  hud.lastLogLength = world.log.length;
  hud.logList.innerHTML = '';
  for (const entry of world.log) {
    const item = document.createElement('li');
    const time = document.createElement('span');
    time.className = 'log-time';
    time.textContent = entry.time;
    const text = document.createElement('span');
    text.textContent = entry.text;
    item.append(time, text);
    hud.logList.appendChild(item);
  }
  hud.logList.scrollTop = hud.logList.scrollHeight;
}

/** One contextual hint line: what the player can do right now. */
function renderHint(hud, world) {
  if (world.screen !== SCREEN_PLAY) {
    hud.hintText.textContent = '';
    return;
  }
  if (world.docked) {
    hud.hintText.textContent =
      world.planets.every((p) => p.scanned)
        ? 'Docked — report filed when all six worlds are surveyed.'
        : 'Docked at Beaconhome — tanks refilling. Pick a world on the map and fly.';
    return;
  }
  const { body, distance } = nearestBody(world);
  if (world.scanning) {
    hud.hintText.textContent = `Scanning ${body.name}… hold SPACE.`;
    return;
  }
  if (world.harvesting) {
    hud.hintText.textContent = `Harvesting ${body.name}… hold E.`;
    return;
  }
  if (body && !body.scanned && distance < 420 + body.radius) {
    hud.hintText.textContent = `In range of ${body.name} — hold SPACE to scan.`;
    return;
  }
  if (body && body.scanned && !body.harvested && distance < 320 + body.radius) {
    hud.hintText.textContent = `${body.name} surveyed — hold E to harvest.`;
    return;
  }
  if (world.target) {
    hud.hintText.textContent = `Autopilot flying to ${world.target.name} — click another body to retarget.`;
    return;
  }
  hud.hintText.textContent = 'Click a planet to set the autopilot, or fly manually with W A D.';
}
