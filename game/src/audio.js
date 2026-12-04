// audio.js — the game's sounds, synthesized live with WebAudio. No audio
// files ship with the game; every beep is built here. All calls are safe
// before any user gesture: the context simply stays silent until one.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

// Unlock audio on the first gesture the browser counts as one.
export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

// One short tone: frequency, seconds, shape, volume.
function tone(freq, seconds, shape, volume, when = 0, slideTo = null) {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  try {
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = shape;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  } catch {
    // Headless or no audio device: the game plays on silently.
  }
}

export function playScanPing() {
  tone(880, 0.5, 'sine', 0.10, 0, 440);
  tone(1320, 0.3, 'sine', 0.05, 0.08);
}

export function playDiscoveryChime() {
  tone(523, 0.25, 'triangle', 0.12);
  tone(659, 0.25, 'triangle', 0.12, 0.12);
  tone(784, 0.45, 'triangle', 0.14, 0.24);
}

export function playDockClunk() {
  tone(180, 0.12, 'square', 0.08, 0, 90);
}

export function playSlingshotWhoosh() {
  tone(220, 0.6, 'sine', 0.09, 0, 660);
}

export function playBuyBlip() {
  tone(1046, 0.12, 'sine', 0.09);
  tone(1568, 0.18, 'sine', 0.07, 0.07);
}

export function playAlarm() {
  tone(330, 0.2, 'sawtooth', 0.07, 0, 220);
  tone(330, 0.2, 'sawtooth', 0.07, 0.28, 220);
}

export function playJumpSwell() {
  tone(196, 0.9, 'triangle', 0.10, 0, 784);
  tone(392, 0.9, 'sine', 0.06, 0.15, 1176);
}
