// Sunpatch Garden — mouse and keyboard input.
// One clear job: turn clicks and keys into calls on the state, using
// the clickable regions render.js lays out. It never draws or rules.

import { CROPS, GRID_COLS, GRID_ROWS } from './config.js';
import {
  buySeed, endDay, harvestPlot, newGame, plantSeed, plotAt, sellBasket,
  shovelPlot, waterPlot,
} from './state.js';
import {
  endDayButtonRect, muteButtonRect, plotRect, seedRowRect,
  sellButtonRect, toolButtonRect,
} from './render.js';
import { sfx, setMuted } from './audio.js';

function inside(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function plotAtPoint(state, x, y) {
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      if (inside(plotRect(col, row), x, y)) return { col, row };
    }
  }
  return null;
}

// Apply the currently held tool to one bed. Returns true when the
// action happened, so the caller knows which sound to play.
export function useToolAt(state, col, row) {
  if (state.tool === 'can') return waterPlot(state, col, row);
  if (state.tool === 'hand') return harvestPlot(state, col, row);
  if (state.tool === 'shovel') return shovelPlot(state, col, row);
  if (state.tool.startsWith('seed:')) return plantSeed(state, col, row);
  return false;
}

export function clickAt(state, x, y) {
  if (inside(muteButtonRect(), x, y)) {
    state.muted = !state.muted;
    setMuted(state.muted);
    return 'click';
  }
  if (state.screen === 'title') {
    state.screen = 'play';
    sfx.click();
    return 'click';
  }
  if (state.screen === 'won' || state.screen === 'lost') {
    return 'restart';
  }
  if (inside(endDayButtonRect(), x, y)) {
    endDay(state);
    return state.screen === 'play' ? 'day' : (state.screen === 'won' ? 'win' : 'lose');
  }
  if (inside(sellButtonRect(), x, y)) {
    const sold = sellBasket(state);
    return sold > 0 ? 'coin' : 'error';
  }
  const toolIds = ['can', 'hand', 'shovel'];
  for (let i = 0; i < toolIds.length; i++) {
    if (inside(toolButtonRect(i), x, y)) {
      state.tool = toolIds[i];
      sfx.click();
      return 'click';
    }
  }
  for (let i = 0; i < CROPS.length; i++) {
    if (inside(seedRowRect(i), x, y)) {
      const crop = CROPS[i];
      if (state.tool === `seed:${crop.id}`) {
        // Clicking the seed you already hold buys one more.
        return buySeed(state, crop.id) ? 'buy' : 'error';
      }
      state.tool = `seed:${crop.id}`;
      sfx.click();
      return 'click';
    }
  }
  const bed = plotAtPoint(state, x, y);
  if (bed) {
    state.cursor = bed;
    const ok = useToolAt(state, bed.col, bed.row);
    if (!ok) return 'error';
    if (state.tool === 'can') return 'water';
    if (state.tool === 'hand') return 'harvest';
    if (state.tool === 'shovel') return 'click';
    return 'plant';
  }
  return null;
}

export function keyDown(state, key) {
  const k = key.toLowerCase();
  if (state.screen === 'title') {
    if (k === 'enter' || k === ' ') { state.screen = 'play'; return 'click'; }
    return null;
  }
  if (state.screen === 'won' || state.screen === 'lost') {
    if (k === 'r' || k === 'enter' || k === ' ') return 'restart';
    return null;
  }
  if (k === 'm') {
    state.muted = !state.muted;
    setMuted(state.muted);
    return 'click';
  }
  if (k === 'n') {
    endDay(state);
    return state.screen === 'play' ? 'day' : (state.screen === 'won' ? 'win' : 'lose');
  }
  if (k === 'c') { state.tool = 'can'; return 'click'; }
  if (k === 'h') { state.tool = 'hand'; return 'click'; }
  if (k === 'x') { state.tool = 'shovel'; return 'click'; }
  const crop = CROPS.find((c) => c.key === k);
  if (crop) { state.tool = `seed:${crop.id}`; return 'click'; }
  const cur = { ...state.cursor };
  if (k === 'arrowleft' || k === 'a') cur.col = Math.max(0, cur.col - 1);
  else if (k === 'arrowright' || k === 'd') cur.col = Math.min(GRID_COLS - 1, cur.col + 1);
  else if (k === 'arrowup' || k === 'w') cur.row = Math.max(0, cur.row - 1);
  else if (k === 'arrowdown' || k === 's') cur.row = Math.min(GRID_ROWS - 1, cur.row + 1);
  else if (k === 'enter' || k === ' ') {
    const ok = useToolAt(state, cur.col, cur.row);
    if (!ok) return 'error';
    if (state.tool === 'can') return 'water';
    if (state.tool === 'hand') return 'harvest';
    if (state.tool === 'shovel') return 'click';
    return 'plant';
  } else return null;
  state.cursor = cur;
  return 'click';
}

export function moveMouse(state, x, y) {
  state.mouse = { x, y };
  state.hover = plotAtPoint(state, x, y);
}

export function restartGame() {
  return newGame();
}
