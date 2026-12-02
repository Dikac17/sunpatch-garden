// Sunpatch Garden — boot, game loop and wiring. One clear job: start the
// canvas at 1280x800, run the frame loop, and connect input to state.
// A ?shot=planting|watering|harvest|market URL parameter (with ?seed=)
// jumps straight into a deterministic showcase scene for screenshots.

import { CANVAS_W, CANVAS_H } from './config.js';
import { newGame } from './state.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

let state = shotName ? applyShot(shotName, seed) : newGame(seed);
let frame = 0;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H);
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  canvas.style.width = `${Math.floor(CANVAS_W * scale)}px`;
  canvas.style.height = `${Math.floor(CANVAS_H * scale)}px`;
}

function announce() {
  if (!statusEl) return;
  const season = state.day;
  statusEl.textContent = state.screen === 'play'
    ? `Day ${season}, ${state.coins} coins. ${state.message}`
    : state.screen === 'gameover'
      ? `Season over. ${state.coins} coins. Press R to play again.`
      : 'Sunpatch Garden. Click or press Enter to start.';
}

function loop() {
  frame++;
  // Popups float up and fade.
  for (const p of state.popups) p.life -= 0.01;
  state.popups = state.popups.filter((p) => p.life > 0);
  render(ctx, state, frame);
  requestAnimationFrame(loop);
}

fitCanvas();
window.addEventListener('resize', fitCanvas);
attachInput(canvas, state, announce);
announce();
requestAnimationFrame(loop);
