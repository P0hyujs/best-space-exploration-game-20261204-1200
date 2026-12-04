// Farlight Survey — deterministic randomness.
// One job: a small seeded generator so the starfield and the screenshot scenes
// are the same on every run for a given seed.

/** Mulberry32: a tiny seeded PRNG with a long, even period. */
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Read the seed from the page URL (?seed=7); fall back to a fresh one. */
export function seedFromUrl() {
  const raw = new URLSearchParams(window.location.search).get('seed');
  const parsed = raw === null ? NaN : Number.parseInt(raw, 10);
  if (Number.isFinite(parsed)) return parsed >>> 0;
  return (Math.random() * 0xffffffff) >>> 0;
}

/** Pick an integer in [min, max] from a seeded random function. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Pick one element of an array from a seeded random function. */
export function randomChoice(random, list) {
  return list[Math.floor(random() * list.length)];
}
