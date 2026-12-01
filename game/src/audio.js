// Sunpatch Garden — tiny synthesised sound effects.
// One clear job: every sound the game makes, built with WebAudio alone.
// No audio files, no network: a few oscillators and a noise buffer.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  const ac = audio();
  if (!ac || muted) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function splash(dur = 0.35, vol = 0.12) {
  const ac = audio();
  if (!ac || muted) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / len) * (1 - i / len);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2400;
  filter.Q.value = 0.7;
  const gain = ac.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start();
}

// One named sound per game action. The game calls these, nothing else.
export const sfx = {
  plant() { tone(180, 0.12, 'sine', 0.2, 0, 90); tone(320, 0.1, 'triangle', 0.12, 0.05); },
  water() { splash(0.4, 0.14); tone(520, 0.25, 'sine', 0.05, 0.05, 880); },
  harvest() { tone(523, 0.12, 'triangle', 0.18); tone(659, 0.12, 'triangle', 0.18, 0.09); tone(784, 0.2, 'triangle', 0.2, 0.18); },
  coin() { tone(988, 0.1, 'square', 0.07); tone(1319, 0.22, 'square', 0.07, 0.08); },
  buy() { tone(440, 0.1, 'triangle', 0.15); tone(587, 0.14, 'triangle', 0.15, 0.08); },
  error() { tone(140, 0.18, 'sawtooth', 0.1, 0, 90); },
  day() { tone(392, 0.14, 'triangle', 0.12); tone(494, 0.14, 'triangle', 0.12, 0.1); tone(587, 0.2, 'triangle', 0.14, 0.2); },
  click() { tone(700, 0.05, 'square', 0.05); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.18, i * 0.13)); },
};
