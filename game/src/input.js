// Sunpatch Garden — mouse and keyboard input. One clear job: turn clicks
// and keys into game actions (pick a tool, pick a seed, use the tool on a
// bed, sell, end the day, mute, restart). Hit-testing uses the same layout
// constants render.js paints with, so a click lands where the eye expects.

import {
  CANVAS_W, CANVAS_H, TOP_H, LEFT_W, RIGHT_W, BOTTOM_H,
  GARDEN_X, GARDEN_Y, GARDEN_W, GARDEN_H, COLS, ROWS,
  CROP_IDS, TOOLS,
} from './config.js';
import { applyTool, sellAll, endDay, newGame } from './state.js';
import { sfx, setMuted } from './audio.js';

function inRect(x, y, rx, ry, rw, rh) {
  return x >= rx && x < rx + rw && y >= ry && y < ry + rh;
}

// Which garden bed (0-11) sits under the point, or -1.
export function plotAtPoint(x, y) {
  if (!inRect(x, y, GARDEN_X, GARDEN_Y, GARDEN_W, GARDEN_H)) return -1;
  const cellW = GARDEN_W / COLS;
  const cellH = GARDEN_H / ROWS;
  const col = Math.floor((x - GARDEN_X) / cellW);
  const row = Math.floor((y - GARDEN_Y) / cellH);
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return -1;
  return row * COLS + col;
}

// Which tool button (by id) sits under the point, or null.
function toolAtPoint(x, y) {
  if (x < 12 || x > LEFT_W - 12) return null;
  let ty = TOP_H + 36;
  for (const tool of TOOLS) {
    if (inRect(x, y, 12, ty, LEFT_W - 24, 42)) return tool.id;
    ty += 50;
  }
  return null;
}

// Which seed row (crop id) sits under the point, or null.
function seedAtPoint(x, y) {
  if (x < 12 || x > LEFT_W - 12) return null;
  let sy = TOP_H + 36 + TOOLS.length * 50 + 6 + 10;
  for (const id of CROP_IDS) {
    if (inRect(x, y, 12, sy, LEFT_W - 24, 40)) return id;
    sy += 46;
  }
  return null;
}

export function attachInput(canvas, state, onAction) {
  const toLocal = (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  };

  canvas.addEventListener('mousemove', (event) => {
    const p = toLocal(event);
    state.mouse = p;
    state.selected = plotAtPoint(p.x, p.y);
  });

  canvas.addEventListener('click', (event) => {
    const p = toLocal(event);
    state.mouse = p;
    if (state.screen === 'title') {
      state.screen = 'play';
      sfx.day();
      onAction();
      return;
    }
    if (state.screen === 'gameover') return;
    // Mute button, top-right of the top bar.
    if (inRect(p.x, p.y, 1200, 12, 64, 40)) {
      state.muted = !state.muted;
      setMuted(state.muted);
      onAction();
      return;
    }
    // Sell-all button, right panel.
    const sellY = TOP_H + 36 + CROP_IDS.length * 36 + 6;
    if (inRect(p.x, p.y, CANVAS_W - RIGHT_W + 12, sellY, RIGHT_W - 24, 44)) {
      const err = sellAll(state);
      if (err) { state.message = err; sfx.error(); } else sfx.coin();
      onAction();
      return;
    }
    // End Day button, bottom of the right panel.
    const endY = CANVAS_H - BOTTOM_H - 56;
    if (inRect(p.x, p.y, CANVAS_W - RIGHT_W + 12, endY, RIGHT_W - 24, 44)) {
      endDay(state);
      sfx.day();
      onAction();
      return;
    }
    const tool = toolAtPoint(p.x, p.y);
    if (tool) {
      state.tool = tool;
      sfx.click();
      onAction();
      return;
    }
    const seed = seedAtPoint(p.x, p.y);
    if (seed) {
      state.seedChoice = seed;
      state.tool = 'seed';
      sfx.click();
      onAction();
      return;
    }
    const plot = plotAtPoint(p.x, p.y);
    if (plot >= 0) {
      const err = applyTool(state, plot);
      if (err) { state.message = err; sfx.error(); }
      else if (state.tool === 'can') sfx.water();
      else if (state.tool === 'basket') sfx.harvest();
      else if (state.tool === 'seed') sfx.plant();
      else if (state.tool === 'trowel') sfx.till();
      else sfx.click();
      onAction();
      return;
    }
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (state.screen === 'title' && (key === 'enter' || key === ' ')) {
      state.screen = 'play';
      sfx.day();
      onAction();
      return;
    }
    if (state.screen === 'gameover' && key === 'r') {
      const fresh = newGame(state.seed);
      Object.assign(state, fresh);
      state.screen = 'play';
      onAction();
      return;
    }
    if (state.screen !== 'play') return;
    const tool = TOOLS.find((t) => t.key === key);
    if (tool) {
      state.tool = tool.id;
      sfx.click();
      onAction();
      return;
    }
    if (key === 'enter') {
      endDay(state);
      sfx.day();
      onAction();
      return;
    }
    if (key === 'm') {
      state.muted = !state.muted;
      setMuted(state.muted);
      onAction();
    }
  });
}
