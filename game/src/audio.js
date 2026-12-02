// Sunpatch Garden — tiny WebAudio sound effects, synthesised, no files.
// One clear job: every sound the game makes (plant, water, harvest, coin,
// click, day) as a short oscillator/envelope blip. Silent until the player
// interacts, and a mute toggle silences it all.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  click() { tone(660, 0.06, 'square', 0.05); },
  till() { tone(180, 0.12, 'triangle', 0.12, 0, 90); },
  plant() { tone(520, 0.09, 'sine', 0.12); tone(780, 0.12, 'sine', 0.10, 0.07); },
  water() { tone(900, 0.18, 'sine', 0.08, 0, 300); tone(1200, 0.14, 'sine', 0.05, 0.08, 500); },
  harvest() { tone(523, 0.10, 'triangle', 0.12); tone(659, 0.10, 'triangle', 0.12, 0.08); tone(784, 0.16, 'triangle', 0.12, 0.16); },
  coin() { tone(988, 0.08, 'square', 0.06); tone(1319, 0.14, 'square', 0.06, 0.07); },
  error() { tone(220, 0.12, 'sawtooth', 0.06, 0, 160); },
  day() { tone(392, 0.10, 'sine', 0.10); tone(523, 0.12, 'sine', 0.10, 0.09); tone(659, 0.16, 'sine', 0.10, 0.18); },
  rain() { tone(1400, 0.25, 'sine', 0.04, 0, 700); },
};
