// Farlight Survey — procedural sound.
// One job: every sound the game makes, synthesized with WebAudio at run time.
// No audio files are shipped; nothing is fetched.

let audioContext = null;

/** Lazily create the shared AudioContext (needs a user gesture first). */
function ensureAudioContext() {
  if (audioContext === null) {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
  }
  if (audioContext.state === 'suspended') void audioContext.resume();
  return audioContext;
}

/** Unlock audio on the first pointer or key gesture. */
export function unlockAudio() {
  ensureAudioContext();
}

/** A short sine blip that slides from `fromHz` to `toHz` over `seconds`. */
function playBlip(fromHz, toHz, seconds, gainValue) {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(fromHz, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), now + seconds);
  gain.gain.setValueAtTime(gainValue, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

/** A two-note chime for a finished scan or a new discovery. */
function playChime() {
  playBlip(660, 660, 0.12, 0.12);
  window.setTimeout(() => playBlip(990, 990, 0.22, 0.12), 110);
}

/** Play the sound for a world event bitmask from stepWorld. */
export function playEventSound(events, EVENT_SCANNED, EVENT_HARVESTED, EVENT_DISCOVERED, EVENT_COMPLETE, EVENT_OVER) {
  if (events & EVENT_SCANNED) playChime();
  if (events & EVENT_HARVESTED) playBlip(420, 840, 0.18, 0.12);
  if (events & EVENT_DISCOVERED) {
    playBlip(520, 520, 0.1, 0.1);
    window.setTimeout(() => playBlip(780, 1040, 0.2, 0.1), 120);
  }
  if (events & EVENT_COMPLETE) {
    playBlip(523, 523, 0.15, 0.12);
    window.setTimeout(() => playBlip(659, 659, 0.15, 0.12), 150);
    window.setTimeout(() => playBlip(784, 784, 0.3, 0.12), 300);
  }
  if (events & EVENT_OVER) playBlip(320, 90, 0.6, 0.12);
}

/** A soft tick while the scanner runs (called once per scan step). */
export function playScanTick() {
  playBlip(880, 880, 0.05, 0.04);
}
