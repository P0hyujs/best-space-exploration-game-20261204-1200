// Farlight Survey — canvas rendering.
// One job: draw the whole world (starfield, star, planets, station, ship,
// particles, scan rings, minimap, end screens) from world state. It never
// changes the world; it only reads it.

import { CANVAS_HEIGHT, CANVAS_WIDTH, HARVEST_RANGE, SCAN_RANGE, STATION_DOCK_RANGE } from './config.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_TITLE, distanceBetween } from './world.js';

const MINIMAP_SIZE = 208;
const MINIMAP_MARGIN = 14;

/** Camera: where the view is centred in world space and how far it zooms. */
export function createCamera() {
  return { x: 0, y: 0, zoom: 0.68, screenWidth: CANVAS_WIDTH, screenHeight: CANVAS_HEIGHT };
}

/** Ease the camera toward the ship so the view glides instead of snapping. */
export function followShip(camera, ship, dt) {
  const k = Math.min(1, dt * 4);
  camera.x += (ship.x - camera.x) * k;
  camera.y += (ship.y - camera.y) * k;
}

/** Draw one frame of the world plus its overlays. */
export function drawWorld(ctx, world, camera, elapsed) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.save();
  ctx.translate(CANVAS_WIDTH / 2 - camera.x * camera.zoom, CANVAS_HEIGHT / 2 - camera.y * camera.zoom);
  ctx.scale(camera.zoom, camera.zoom);
  drawNebulae(ctx, world, camera);
  drawStarfield(ctx, world, camera, elapsed);
  drawStar(ctx);
  drawOrbitRings(ctx, world);
  for (const body of world.planets) drawPlanet(ctx, body, elapsed);
  drawStation(ctx, world, elapsed);
  for (const anomaly of world.anomalies) {
    if (anomaly.revealed) drawAnomaly(ctx, anomaly, elapsed);
  }
  drawShipTrail(ctx, world);
  drawShip(ctx, world.ship, elapsed);
  drawTargetLine(ctx, world);
  drawScanRing(ctx, world);
  ctx.restore();
  drawMinimap(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitleScreen(ctx, world);
  if (world.screen === SCREEN_COMPLETE) drawEndScreen(ctx, world, true);
  if (world.screen === SCREEN_OVER) drawEndScreen(ctx, world, false);
}

function drawNebulae(ctx, world, camera) {
  for (const nebula of world.starfield.nebulae) {
    const dx = nebula.x - camera.x;
    const dy = nebula.y - camera.y;
    if (Math.abs(dx) > 2400 || Math.abs(dy) > 1800) continue;
    const gradient = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
    gradient.addColorStop(0, `rgba(${nebula.hue},${nebula.alpha})`);
    gradient.addColorStop(1, `rgba(${nebula.hue},0)`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(nebula.x, nebula.y, nebula.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStarfield(ctx, world, camera, elapsed) {
  for (const star of world.starfield.stars) {
    const dx = star.x - camera.x;
    const dy = star.y - camera.y;
    if (Math.abs(dx) > 1400 || Math.abs(dy) > 1100) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 1.7 + star.twinkle);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = star.warm ? '#ffe6b8' : '#dfeaff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx) {
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 420);
  gradient.addColorStop(0, 'rgba(255,236,180,0.95)');
  gradient.addColorStop(0.25, 'rgba(255,190,90,0.55)');
  gradient.addColorStop(1, 'rgba(255,150,40,0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, 420, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 190);
  core.addColorStop(0, '#fff6d8');
  core.addColorStop(0.7, '#ffcf6e');
  core.addColorStop(1, '#ff9a2f');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 190, 0, Math.PI * 2);
  ctx.fill();
}

function drawOrbitRings(ctx, world) {
  ctx.strokeStyle = 'rgba(140,170,255,0.14)';
  ctx.lineWidth = 1.5;
  for (const body of world.planets) {
    ctx.beginPath();
    ctx.arc(0, 0, body.orbitRadius, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** A planet: banded disc, terminator shadow, ring for the gas giant, label. */
function drawPlanet(ctx, body, elapsed) {
  const [base, dark, light] = body.colors;
  const gradient = ctx.createRadialGradient(
    body.x - body.radius * 0.35,
    body.y - body.radius * 0.4,
    body.radius * 0.1,
    body.x,
    body.y,
    body.radius,
  );
  gradient.addColorStop(0, light);
  gradient.addColorStop(0.55, base);
  gradient.addColorStop(1, dark);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands and craters for texture.
  ctx.save();
  ctx.beginPath();
  ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = dark;
  for (let i = 0; i < 4; i += 1) {
    const bandY = body.y - body.radius + ((i + 0.5) * body.radius * 2) / 4;
    ctx.fillRect(body.x - body.radius, bandY, body.radius * 2, body.radius * 0.16);
  }
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#000000';
  const craterCount = body.id === 'ember' ? 5 : 3;
  for (let i = 0; i < craterCount; i += 1) {
    const cx = body.x + Math.sin(i * 2.3 + body.angle) * body.radius * 0.55;
    const cy = body.y + Math.cos(i * 1.7) * body.radius * 0.5;
    ctx.beginPath();
    ctx.arc(cx, cy, body.radius * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  // Night side: shadow from the star at the origin.
  const toStar = Math.atan2(0 - body.y, 0 - body.x);
  const shadow = ctx.createLinearGradient(
    body.x + Math.cos(toStar) * body.radius,
    body.y + Math.sin(toStar) * body.radius,
    body.x - Math.cos(toStar) * body.radius,
    body.y - Math.sin(toStar) * body.radius,
  );
  shadow.addColorStop(0, 'rgba(0,0,10,0)');
  shadow.addColorStop(1, 'rgba(0,0,10,0.55)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = shadow;
  ctx.fillRect(body.x - body.radius, body.y - body.radius, body.radius * 2, body.radius * 2);
  ctx.restore();
  if (body.id === 'brume') drawGasGiantRing(ctx, body);
  drawBodyLabel(ctx, body);
  if (body.scanned) drawSurveyedTick(ctx, body);
  else drawUnscannedMarker(ctx, body, elapsed);
}

function drawGasGiantRing(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(-0.35);
  ctx.strokeStyle = 'rgba(242,216,160,0.55)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, body.radius * 1.7, body.radius * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBodyLabel(ctx, body) {
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(230,238,255,0.92)';
  ctx.fillText(body.name.toUpperCase(), body.x, body.y - body.radius - 12);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(180,195,230,0.75)';
  ctx.fillText(body.kind, body.x, body.y - body.radius + 4);
  if (!body.scanned) {
    ctx.fillStyle = 'rgba(255,214,120,0.9)';
    ctx.fillText('UNSURVEYED', body.x, body.y + body.radius + 20);
  }
}

function drawSurveyedTick(ctx, body) {
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8be28b';
  ctx.fillText('✓ SURVEYED', body.x, body.y + body.radius + 20);
}

function drawUnscannedMarker(ctx, body, elapsed) {
  const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.4);
  ctx.strokeStyle = `rgba(255,214,120,${0.35 + pulse * 0.4})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(body.x, body.y, body.radius + 10 + pulse * 4, 0, Math.PI * 2);
  ctx.stroke();
}

function drawStation(ctx, world, elapsed) {
  const st = world.station;
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(elapsed * 0.25);
  ctx.fillStyle = '#c8d4ea';
  ctx.fillRect(-26, -6, 52, 12);
  ctx.fillStyle = '#7f93b8';
  ctx.fillRect(-8, -14, 16, 28);
  ctx.fillStyle = '#ffd678';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(230,238,255,0.92)';
  ctx.fillText('BEACONHOME', st.x, st.y - 34);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(180,195,230,0.75)';
  ctx.fillText('dock • refuel • file report', st.x, st.y - 18);
  const pulse = 0.4 + 0.3 * Math.sin(elapsed * 2);
  ctx.strokeStyle = `rgba(139,226,139,${pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(st.x, st.y, STATION_DOCK_RANGE * 0.28, 0, Math.PI * 2);
  ctx.stroke();
}

function drawAnomaly(ctx, anomaly, elapsed) {
  const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3);
  ctx.strokeStyle = `rgba(190,140,255,${0.5 + pulse * 0.4})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(anomaly.x, anomaly.y, anomaly.radius + 8 + pulse * 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#c9a6ff';
  ctx.beginPath();
  ctx.arc(anomaly.x, anomaly.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e2ccff';
  ctx.fillText(`? ${anomaly.name.toUpperCase()}`, anomaly.x, anomaly.y - anomaly.radius - 14);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,180,240,0.8)';
  ctx.fillText(anomaly.kind, anomaly.x, anomaly.y - anomaly.radius + 2);
}

function drawShipTrail(ctx, world) {
  const ship = world.ship;
  for (const dot of ship.trail) {
    ctx.globalAlpha = Math.max(0, dot.life) * 0.5;
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The surveyor: a small dart silhouette with a thrust flame and drift wake. */
function drawShip(ctx, ship, elapsed) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 14 + Math.sin(elapsed * 40) * 5 + Math.random() * 4;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flicker, 0);
    flame.addColorStop(0, 'rgba(255,220,120,0.95)');
    flame.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flicker, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#5a6b8c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#59b7ff';
  ctx.beginPath();
  ctx.arc(4, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Dotted route line from the ship to the autopilot target. */
function drawTargetLine(ctx, world) {
  const target = world.target;
  if (!target) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(127,212,255,0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(world.ship.x, world.ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(127,212,255,0.9)';
  ctx.beginPath();
  ctx.arc(target.x, target.y, target.radius + 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Scan / harvest progress ring around the body being worked on. */
function drawScanRing(ctx, world) {
  const active = world.scanning ?? world.harvesting;
  if (!active) return;
  const progress = world.scanning ? active.scanProgress : active.harvestProgress;
  const label = world.scanning ? 'SCANNING' : 'HARVESTING';
  const radius = active.radius + 26;
  ctx.save();
  ctx.strokeStyle = 'rgba(127,212,255,0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(active.x, active.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(active.x, active.y, radius, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#bfe6ff';
  ctx.fillText(`${label} ${Math.floor(progress * 100)}%`, active.x, active.y - radius - 30);
  ctx.restore();
  // Range hints around the ship while working a body.
  ctx.save();
  ctx.strokeStyle = 'rgba(127,212,255,0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(world.ship.x, world.ship.y, SCAN_RANGE, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Corner minimap: whole system, ship, station, bodies, target. */
function drawMinimap(ctx, world) {
  const x0 = CANVAS_WIDTH - MINIMAP_SIZE - MINIMAP_MARGIN;
  const y0 = MINIMAP_MARGIN;
  ctx.save();
  ctx.fillStyle = 'rgba(6,12,28,0.78)';
  ctx.strokeStyle = 'rgba(140,170,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x0, y0, MINIMAP_SIZE, MINIMAP_SIZE, 8);
  ctx.fill();
  ctx.stroke();
  const scale = MINIMAP_SIZE / 2 / 3800;
  const toMap = (wx, wy) => ({ x: x0 + MINIMAP_SIZE / 2 + wx * scale, y: y0 + MINIMAP_SIZE / 2 + wy * scale });
  const star = toMap(0, 0);
  ctx.fillStyle = '#ffcf6e';
  ctx.beginPath();
  ctx.arc(star.x, star.y, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const body of world.planets) {
    const p = toMap(body.x, body.y);
    ctx.fillStyle = body.scanned ? '#8be28b' : body.colors[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, body.scanned ? 3.5 : 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const anomaly of world.anomalies) {
    if (!anomaly.revealed) continue;
    const p = toMap(anomaly.x, anomaly.y);
    ctx.fillStyle = '#c9a6ff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const st = toMap(world.station.x, world.station.y);
  ctx.strokeStyle = '#e8eefc';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(st.x - 4, st.y - 4, 8, 8);
  const ship = toMap(world.ship.x, world.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(200,212,240,0.9)';
  ctx.fillText('KESTREL REACH', x0 + 8, y0 + MINIMAP_SIZE - 8);
  ctx.restore();
}

function drawTitleScreen(ctx, world) {
  ctx.fillStyle = 'rgba(3,6,16,0.8)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf1ff';
  ctx.font = '700 54px system-ui, sans-serif';
  ctx.fillText('FARLIGHT SURVEY', CANVAS_WIDTH / 2, 210);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#9fc3ff';
  ctx.fillText('Chart the Kestrel Reach  •  Survey six worlds  •  File the report home', CANVAS_WIDTH / 2, 252);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#d7e2f5';
  const lines = [
    'W / ↑ thrust      A D / ← → steer      S brake      SPACE scan      E harvest',
    'Click a planet to set the autopilot — it shows the route and flies it for you.',
    'Fuel burns with every thrust. Brume scoops it back; Beaconhome refills it.',
    'Every full survey extends the window by 60s. Survey all six worlds, then dock',
    'at Beaconhome to file the report before the clock runs out.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_WIDTH / 2, 320 + i * 28));
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd678';
  ctx.fillText('Press ENTER or click to launch', CANVAS_WIDTH / 2, 500);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,212,240,0.8)';
  ctx.fillText('A complete space exploration game — keyboard and mouse, no network needed.', CANVAS_WIDTH / 2, 540);
}

function drawEndScreen(ctx, world, won) {
  ctx.fillStyle = won ? 'rgba(4,20,10,0.66)' : 'rgba(20,6,6,0.66)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#8be28b' : '#ff9a8a';
  ctx.font = '700 46px system-ui, sans-serif';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'SURVEY ENDED', CANVAS_WIDTH / 2, 220);
  ctx.fillStyle = '#eaf1ff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(
    won ? 'Report filed at Beaconhome. The Reach is charted.' : 'The window closed before the report was filed.',
    CANVAS_WIDTH / 2,
    264,
  );
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#d7e2f5';
  const rows = [
    `Final score: ${world.score}`,
    `Worlds surveyed: ${world.surveyedCount} of 6   •   Hidden sites found: ${world.discoveredCount} of 3`,
    `Cargo — ore ${world.ore}  •  samples ${world.samples}  •  relics ${world.relics}  •  fuel ${Math.floor(world.fuel)}`,
    `Time left: ${Math.floor(world.timeLeft)}s`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, CANVAS_WIDTH / 2, 320 + i * 32));
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffd678';
  ctx.fillText('Press R to fly again', CANVAS_WIDTH / 2, 490);
}
