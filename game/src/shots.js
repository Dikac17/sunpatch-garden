// Sunpatch Garden — deterministic screenshot scenes.
// One clear job: given `?shot=<name>` in the page URL, arrange a real
// game state that shows one moment of play (planting, watering,
// harvesting, the shop and the season calendar). The screenshots the
// maker takes are real renders of the game running in these states.

import { CROPS, CROP_BY_ID } from './config.js';
import { emptyPlot } from './state.js';
import { plotRect } from './render.js';

function setPlot(state, col, row, cropId, points, moisture = 0, wilted = false) {
  const plot = state.plots[row * 4 + col];
  Object.assign(plot, emptyPlot(), {
    crop: cropId, points, moisture, wilted, dryDays: wilted ? 3 : 0,
  });
}

function setMouseOver(state, col, row) {
  const r = plotRect(col, row);
  state.mouse = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  state.hover = { col, row };
  state.cursor = { col, row };
}

function base(state, day, coins) {
  state.screen = 'play';
  state.day = day;
  state.coins = coins;
  state.message = '';
  state.log = [];
}

// Planting: Spring day 3, a lettuce seed in hand over an empty bed,
// sprouts and young plants already growing around it.
function planting(state) {
  base(state, 3, 52);
  state.tool = 'seed:lettuce';
  state.seeds = { lettuce: 4, strawberry: 2, tomato: 1 };
  state.message = 'Pick a seed, then click an empty bed to plant it.';
  setPlot(state, 0, 0, 'lettuce', 1, 2);
  setPlot(state, 1, 0, 'lettuce', 2, 1);
  setPlot(state, 3, 0, 'strawberry', 1, 2);
  setPlot(state, 0, 1, 'lettuce', 2, 0);
  setPlot(state, 1, 1, 'strawberry', 2, 2);
  setMouseOver(state, 2, 0);
}

// Watering: Summer day 12, the watering can in hand over a thirsty
// tomato bed, crops at every stage of growth across the garden.
function watering(state) {
  base(state, 12, 148);
  state.tool = 'can';
  state.seeds = { lettuce: 2, tomato: 3, sunflower: 2, strawberry: 1 };
  state.message = 'Watering can in hand — click a bed to water it.';
  setPlot(state, 0, 0, 'tomato', 2, 2);
  setPlot(state, 1, 0, 'sunflower', 1, 0);
  setPlot(state, 2, 0, 'tomato', 3, 2);
  setPlot(state, 3, 0, 'lettuce', 2, 1);
  setPlot(state, 0, 1, 'strawberry', 3, 0);
  setPlot(state, 1, 1, 'tomato', 1, 2);
  setPlot(state, 2, 1, 'sunflower', 3, 2);
  setPlot(state, 3, 1, 'lettuce', 0, 0);
  setPlot(state, 0, 2, 'tomato', 3, 0);
  setPlot(state, 2, 2, 'strawberry', 2, 2);
  setMouseOver(state, 1, 0);
}

// Harvest: Autumn day 24, ripe pumpkins and tomatoes everywhere, the
// harvest basket full and ready to sell.
function harvest(state) {
  base(state, 24, 312);
  state.tool = 'hand';
  state.seeds = { pumpkin: 2, carrot: 3, tomato: 1 };
  state.basket = { tomato: 6, pumpkin: 4, carrot: 3 };
  state.message = 'Harvest time! Click a ripe crop, then sell the basket.';
  setPlot(state, 0, 0, 'pumpkin', 5, 1);
  setPlot(state, 1, 0, 'tomato', 3, 0);
  setPlot(state, 2, 0, 'pumpkin', 5, 2);
  setPlot(state, 3, 0, 'carrot', 3, 1);
  setPlot(state, 0, 1, 'tomato', 3, 2);
  setPlot(state, 1, 1, 'pumpkin', 4, 0);
  setPlot(state, 2, 1, 'carrot', 3, 0);
  setPlot(state, 3, 1, 'pumpkin', 5, 1);
  setPlot(state, 0, 2, 'carrot', 2, 2);
  setPlot(state, 1, 2, 'tomato', 2, 1);
  setMouseOver(state, 0, 0);
}

// Market: Winter day 33, the shop stocked, the basket full, the goal
// nearly reached and the calendar deep into Winter.
function market(state) {
  base(state, 33, 640);
  state.tool = 'seed:kale';
  state.seeds = { kale: 3, carrot: 2, pumpkin: 1 };
  state.basket = { kale: 4, carrot: 6, pumpkin: 2 };
  state.earned = 512;
  state.message = 'Winter! Kale is in season — buy seeds, plant, and push for the goal.';
  setPlot(state, 0, 0, 'kale', 3, 2);
  setPlot(state, 1, 0, 'carrot', 3, 0);
  setPlot(state, 2, 0, 'kale', 4, 1);
  setPlot(state, 3, 0, 'carrot', 1, 2);
  setPlot(state, 0, 1, 'kale', 2, 0);
  setPlot(state, 1, 1, 'carrot', 3, 2);
  setPlot(state, 2, 1, 'pumpkin', 5, 0);
  setPlot(state, 0, 2, 'kale', 1, 2);
  setMouseOver(state, 1, 0);
}

const SCENES = { planting, watering, harvest, market };

// Arrange the state for a screenshot scene. Returns the scene name,
// or null when the URL names no scene (normal play).
export function applyShot(state) {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('shot');
  if (!name || !SCENES[name]) return null;
  SCENES[name](state);
  return name;
}

export function shotNames() {
  return Object.keys(SCENES);
}

// Crop ids, for the shop rows' hit test order in render.js.
export function cropList() {
  return CROPS.map((c) => CROP_BY_ID[c.id]);
}
