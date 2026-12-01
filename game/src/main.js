// Sunpatch Garden — boot and the frame loop.
// One clear job: start the game, keep the canvas the size of its
// window, forward mouse and keyboard events to input.js, and draw
// every frame. All rules live in state.js, all drawing in render.js.

import { CANVAS_W, CANVAS_H } from './config.js';
import { newGame } from './state.js';
import { drawGame } from './render.js';
import { clickAt, keyDown, moveMouse, restartGame } from './input.js';
import { applyShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let state = newGame();

// A `?shot=` URL starts straight into a staged scene for screenshots.
applyShot(state);

function resize() {
  const scale = Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H);
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  canvas.style.width = `${Math.floor(CANVAS_W * scale)}px`;
  canvas.style.height = `${Math.floor(CANVAS_H * scale)}px`;
}

// Map a pointer event's client position onto the game's own 1280x800.
function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * CANVAS_W,
    y: ((event.clientY - rect.top) / rect.height) * CANVAS_H,
  };
}

function playSound(kind) {
  if (!kind) return;
  if (kind === 'restart') {
    state = restartGame();
    applyShot(state);
    sfx.click();
    return;
  }
  if (kind === 'win') { sfx.win(); return; }
  if (kind === 'lose') { sfx.error(); return; }
  const fn = sfx[kind];
  if (typeof fn === 'function') fn();
}

canvas.addEventListener('pointermove', (event) => {
  const p = toGameCoords(event);
  moveMouse(state, p.x, p.y);
});

canvas.addEventListener('pointerdown', (event) => {
  const p = toGameCoords(event);
  playSound(clickAt(state, p.x, p.y));
});

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
    event.preventDefault();
  }
  playSound(keyDown(state, event.key));
});

window.addEventListener('resize', resize);
resize();

let lastStatus = '';
function frame(t) {
  drawGame(ctx, state, t);
  // Keep the screen-reader status line in step with the message.
  if (state.message !== lastStatus) {
    lastStatus = state.message;
    statusEl.textContent = lastStatus;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
