// Sunpatch Garden — deterministic screenshot setups. One clear job: turn a
// fresh game into each of the four showcase scenes the dossier ships, by
// playing the real rules (till, plant, water, end the day) with a fixed
// seed — never by painting a fake state. The same seed always gives the
// same four pictures.

import {
  GARDEN_X, GARDEN_Y, GARDEN_W, GARDEN_H, COLS, ROWS,
} from './config.js';
import { newGame, till, plant, water, harvest, endDay } from './state.js';

function plotCenter(index) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  return {
    x: GARDEN_X + col * (GARDEN_W / COLS) + GARDEN_W / COLS / 2,
    y: GARDEN_Y + row * (GARDEN_H / ROWS) + GARDEN_H / ROWS / 2,
  };
}

function base(seed) {
  const state = newGame(seed);
  state.screen = 'play';
  return state;
}

function plantRow(state, cropId, plots) {
  state.seedChoice = cropId;
  for (const i of plots) {
    till(state, i);
    plant(state, i);
  }
}

// 1-planting: fresh beds, seeds just in the ground, tomato chosen next.
function shotPlanting(seed) {
  const state = base(seed);
  plantRow(state, 'sunpetal', [0, 1]);
  plantRow(state, 'moonberry', [2]);
  plantRow(state, 'carrot', [3]);
  till(state, 4);
  till(state, 5);
  water(state, 0);
  water(state, 1);
  water(state, 2);
  state.tool = 'seed';
  state.seedChoice = 'tomato';
  state.mouse = plotCenter(6);
  state.selected = 6;
  state.message = 'Beds tilled, seeds in! Pick a crop and plant the next bed.';
  return state;
}

// 2-watering: crops at sprout and young stages, thirsty beds, can in hand.
function shotWatering(seed) {
  const state = base(seed);
  plantRow(state, 'sunpetal', [0, 1]);
  plantRow(state, 'moonberry', [2, 3]);
  plantRow(state, 'carrot', [4, 5]);
  plantRow(state, 'tomato', [6, 7]);
  water(state, 0);
  water(state, 1);
  water(state, 2);
  endDay(state);
  state.tool = 'can';
  state.mouse = plotCenter(4);
  state.selected = 4;
  state.message = 'Day 2 — the unwatered beds are thirsty. Water them or growth stalls!';
  return state;
}

// 3-harvest: ripe crops glowing READY, basket in hand, one already picked.
function shotHarvest(seed) {
  const state = base(seed);
  plantRow(state, 'sunpetal', [0, 1]);
  plantRow(state, 'carrot', [2, 3]);
  plantRow(state, 'moonberry', [4]);
  plantRow(state, 'tomato', [5]);
  for (const i of [0, 1, 2, 3, 4, 5]) water(state, i);
  endDay(state);
  for (const i of [0, 1, 2, 3, 4, 5]) water(state, i);
  endDay(state);
  for (const i of [0, 1, 2, 3, 4, 5]) water(state, i);
  endDay(state);
  state.tool = 'basket';
  harvest(state, 0);
  state.mouse = plotCenter(1);
  state.selected = 1;
  state.message = 'Ripe at last! Harvest the glowing beds, then sell at the market.';
  return state;
}

// 4-market: basket full of harvest, prices up, cursor on SELL ALL.
// A couple of fresh sprouts go back in so the garden is not bare.
function shotMarket(seed) {
  const state = shotHarvest(seed);
  harvest(state, 1);
  harvest(state, 2);
  harvest(state, 3);
  harvest(state, 4);
  state.seedChoice = 'sunpetal';
  plant(state, 0);
  plant(state, 1);
  water(state, 0);
  water(state, 1);
  state.tool = 'hand';
  // At the button's right end, so the cursor badge never covers its label
  // and stays fully inside the canvas.
  state.mouse = { x: 1235, y: 64 + 36 + 5 * 36 + 6 + 22 };
  state.message = 'Basket full! Moonberries pay double in Spring — sell them now.';
  return state;
}

export const SHOTS = {
  planting: shotPlanting,
  watering: shotWatering,
  harvest: shotHarvest,
  market: shotMarket,
};

// Build the named scene (default: planting) at the given seed.
export function applyShot(name, seed = 7) {
  const build = SHOTS[name] ?? SHOTS.planting;
  return build(seed);
}
