// Farlight Survey — tuning and world definition.
// One job: every number and name that shapes the Kestrel Reach system lives here,
// so the rest of the game reads intent, not magic constants.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const MISSION_SECONDS = 600; // survey window: 10 minutes of ship time
export const SURVEY_EXTENSION_SECONDS = 60; // +time granted per fully surveyed world
export const FUEL_MAX = 100;
export const THRUST_ACCEL = 150; // world units per second squared
export const THRUST_FUEL_PER_SECOND = 2.4;
export const MAX_SPEED = 280;
export const SHIP_DRAG = 0.045; // faint damping so drift stays visible but controllable
export const SCAN_RANGE = 320; // must be this close to a body to scan it
export const SCAN_SECONDS = 2.2;
export const SCAN_FUEL_COST = 3;
export const HARVEST_RANGE = 220;
export const HARVEST_SECONDS = 1.6;
export const STATION_DOCK_RANGE = 260; // Beaconhome refuel + file report
export const SCOOP_RANGE = 300; // Brume gas-giant fuel scoop
export const ANOMALY_REVEAL_RANGE = 420; // flying close reveals a hidden anomaly
export const AUTOPILOT_ARRIVE_RANGE = 180;

/** The six worlds of Kestrel Reach, inner orbit outward. */
export const PLANETS = [
  {
    id: 'ember',
    name: 'Ember',
    kind: 'lava world',
    orbitRadius: 560,
    radius: 64,
    orbitSpeed: 0.055,
    startAngle: 0.6,
    colors: ['#ff7a2f', '#c23b12', '#ffb347'],
    resource: 'ore',
    resourceYield: 34,
    blurb: 'Rivers of cooling basalt. Rich ore veins under the crust.',
    surveyNote: 'Ember surveyed: ore veins mapped, 34 ore assayed.',
  },
  {
    id: 'thale',
    name: 'Thale',
    kind: 'ocean world',
    orbitRadius: 980,
    radius: 92,
    orbitSpeed: 0.04,
    startAngle: 2.4,
    colors: ['#2f8fff', '#0b4d8f', '#7fd4ff'],
    resource: 'samples',
    resourceYield: 26,
    blurb: 'A single world-ocean. Microbial mats bloom in the shallows.',
    surveyNote: 'Thale surveyed: microbial samples secured, 26 vials.',
    revealsAnomaly: 'ark',
  },
  {
    id: 'vireo',
    name: 'Vireo',
    kind: 'jungle world',
    orbitRadius: 1420,
    radius: 104,
    orbitSpeed: 0.03,
    startAngle: 4.4,
    colors: ['#3fae5a', '#1d6b33', '#a5e08a'],
    resource: 'samples',
    resourceYield: 30,
    blurb: 'Canopy from pole to pole. Spore clouds drift for kilometres.',
    surveyNote: 'Vireo surveyed: spore samples secured, 30 vials.',
  },
  {
    id: 'brume',
    name: 'Brume',
    kind: 'gas giant',
    orbitRadius: 1980,
    radius: 168,
    orbitSpeed: 0.021,
    startAngle: 1.2,
    colors: ['#d8a35f', '#a8763e', '#f2d8a0'],
    resource: 'fuel',
    resourceYield: 0,
    blurb: 'Scoop hydrogen from the cloud tops to refill the tanks.',
    surveyNote: 'Brume surveyed: scoop lanes charted. Fuel is free here.',
  },
  {
    id: 'karg',
    name: 'Karg',
    kind: 'ice world',
    orbitRadius: 2620,
    radius: 84,
    orbitSpeed: 0.016,
    startAngle: 5.6,
    colors: ['#cfe8ff', '#7fb2e0', '#ffffff'],
    resource: 'ore',
    resourceYield: 42,
    blurb: 'Glaciers hide metallic asteroids frozen into the ice.',
    surveyNote: 'Karg surveyed: frozen ore recovered, 42 units.',
    revealsAnomaly: 'crystals',
  },
  {
    id: 'nyx',
    name: 'Nyx',
    kind: 'dark world',
    orbitRadius: 3300,
    radius: 76,
    orbitSpeed: 0.012,
    startAngle: 3.3,
    colors: ['#5a5f8a', '#2c2f4d', '#9aa3d6'],
    resource: 'relics',
    resourceYield: 2,
    blurb: 'Almost no light reaches here. Something old orbits the dark side.',
    surveyNote: 'Nyx surveyed: 2 relic fragments recovered from the dark side.',
  },
];

/** Hidden sites: revealed by a scan elsewhere, or by flying close. */
export const ANOMALIES = [
  {
    id: 'ark',
    name: 'Derelict Ark',
    kind: 'derelict ship',
    x: 1560,
    y: -2350,
    radius: 46,
    resource: 'relics',
    resourceYield: 3,
    blurb: 'A generation ship, cold for centuries. Its vault is intact.',
    surveyNote: 'Derelict Ark surveyed: 3 relic fragments from the vault.',
    revealedBy: 'scan of Thale',
  },
  {
    id: 'crystals',
    name: 'Crystal Field',
    kind: 'crystal field',
    x: -2900,
    y: 1750,
    radius: 40,
    resource: 'samples',
    resourceYield: 36,
    blurb: 'Singing crystals grow in the void. They store starlight.',
    surveyNote: 'Crystal Field surveyed: 36 resonance samples.',
    revealedBy: 'scan of Karg',
  },
  {
    id: 'echo',
    name: 'Signal Echo',
    kind: 'signal source',
    x: 3400,
    y: 900,
    radius: 34,
    resource: 'ore',
    resourceYield: 48,
    blurb: 'A repeating beacon from beyond the rim. Its casing is pure alloy.',
    surveyNote: 'Signal Echo surveyed: beacon alloy recovered, 48 ore.',
    revealedBy: 'flying close',
  },
];

export const STATION = {
  name: 'Beaconhome',
  orbitRadius: 760,
  startAngle: 5.0,
  orbitSpeed: 0.048,
  radius: 30,
};

export const STAR = { name: 'Kestrel', radius: 190 };

export const SCORE = {
  ore: 1, // credits per ore
  sample: 10, // science points per sample vial
  relic: 50, // points per relic fragment
  surveyBonus: 120, // per fully surveyed body
  timeBonusPerSecond: 2, // leftover mission time when the report is filed
};
