// Sunpatch Garden — game state and rules. One clear job: everything the
// game IS (plots, coins, day, season, weather, market) and everything the
// player can DO to it (till, plant, water, harvest, sell, end the day).
// No drawing here, no input here — pure logic, driven by a seeded stream.

import {
  COLS, ROWS, PLOTS, DAYS_PER_SEASON, GOAL_DAY, GOAL_COINS, START_COINS,
  SEASONS, CROPS, CROP_IDS, WATER_DAILY_DRINK, WATER_GROW_MIN,
  WEATHER, MARKET_DRIFT, WINTER_GROWTH,
} from './config.js';
import { makeRng, pickWeighted, drift } from './random.js';

export function seasonOf(day) {
  const index = Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length;
  return SEASONS[index];
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function newGame(seed = 7) {
  const rng = makeRng(seed);
  const state = {
    seed,
    day: 1,
    coins: START_COINS,
    weather: 'sunny',
    tool: 'trowel',
    seedChoice: 'sunpetal',
    selected: -1,
    muted: false,
    screen: 'title',
    message: 'Welcome to Sunpatch Garden! Till a plot, plant a seed, keep it watered.',
    popups: [],
    plots: [],
    inventory: {},
    market: {},
    stats: { planted: 0, watered: 0, harvested: 0, earned: 0, sold: 0 },
    rng,
  };
  for (let i = 0; i < PLOTS; i++) {
    state.plots.push({ tilled: false, crop: null, age: 0, water: 0, thirstyDays: 0 });
  }
  for (const id of CROP_IDS) {
    state.inventory[id] = 0;
    state.market[id] = 1;
  }
  return state;
}

export function plotAt(state, index) {
  return state.plots[index];
}

export function plotRowCol(index) {
  return { row: Math.floor(index / COLS), col: index % COLS };
}

export function isMature(state, plot) {
  if (!plot.crop) return false;
  return plot.age >= CROPS[plot.crop].growDays;
}

// The price a harvested crop sells for today: base × season bonus × market drift.
export function priceOf(state, cropId) {
  const season = seasonOf(state.day);
  const bonus = season.bonus[cropId] ?? 1;
  return Math.max(1, Math.round(CROPS[cropId].sell * bonus * state.market[cropId]));
}

export function seasonBonusOf(state, cropId) {
  return seasonOf(state.day).bonus[cropId] ?? 1;
}

function addPopup(state, x, y, text, color) {
  state.popups.push({ x, y, text, color: color ?? '#2f7d32', life: 1 });
}

export function till(state, index) {
  const plot = state.plots[index];
  if (plot.tilled) return 'Already tilled — pick a seed and plant it.';
  plot.tilled = true;
  plot.water = 40;
  state.message = `Plot ${index + 1} tilled. The soil is ready for seed.`;
  return null;
}

export function plant(state, index) {
  const plot = state.plots[index];
  const crop = CROPS[state.seedChoice];
  if (!plot.tilled) return 'Till the plot first (Trowel), then plant.';
  if (plot.crop) return 'Something is already growing here.';
  if (state.coins < crop.cost) return `Not enough coins — ${crop.name} seeds cost ${crop.cost}.`;
  state.coins -= crop.cost;
  plot.crop = state.seedChoice;
  plot.age = 0;
  plot.thirstyDays = 0;
  state.stats.planted++;
  state.message = `Planted ${crop.name} in plot ${index + 1}. Keep it watered!`;
  return null;
}

export function water(state, index) {
  const plot = state.plots[index];
  if (!plot.tilled) return 'Nothing to water — till the plot first.';
  plot.water = 100;
  plot.thirstyDays = 0;
  state.stats.watered++;
  state.message = plot.crop
    ? `Watered the ${CROPS[plot.crop].name}. It drinks happily.`
    : 'Watered the soil. Ready for seed.';
  return null;
}

export function harvest(state, index) {
  const plot = state.plots[index];
  if (!plot.crop) return 'Nothing growing here to harvest.';
  if (!isMature(state, plot)) {
    const left = CROPS[plot.crop].growDays - plot.age;
    return `${CROPS[plot.crop].name} needs ${left} more day${left > 1 ? 's' : ''}.`;
  }
  const cropId = plot.crop;
  state.inventory[cropId]++;
  state.stats.harvested++;
  plot.crop = null;
  plot.age = 0;
  state.message = `Harvested a ${CROPS[cropId].name}! Sell it at the market (right panel).`;
  return null;
}

export function inspect(state, index) {
  const plot = state.plots[index];
  if (!plot.tilled) return `Plot ${index + 1}: wild grass. Till it to start a bed.`;
  if (!plot.crop) return `Plot ${index + 1}: tilled soil, water ${plot.water}%. Plant a seed!`;
  const crop = CROPS[plot.crop];
  if (isMature(state, plot)) return `Plot ${index + 1}: ${crop.name} is RIPE — harvest it!`;
  const left = crop.growDays - plot.age;
  const thirst = plot.water < WATER_GROW_MIN ? ' It is thirsty — water it or growth stalls.' : '';
  return `Plot ${index + 1}: ${crop.name}, day ${plot.age} of ${crop.growDays} (${left} to go), water ${plot.water}%.${thirst}`;
}

// Sell everything in the harvest basket at today's market prices.
export function sellAll(state) {
  let count = 0;
  let earned = 0;
  for (const id of CROP_IDS) {
    const n = state.inventory[id];
    if (n > 0) {
      const got = n * priceOf(state, id);
      earned += got;
      count += n;
      state.inventory[id] = 0;
    }
  }
  if (count === 0) return 'Basket is empty — harvest ripe crops first.';
  state.coins += earned;
  state.stats.earned += earned;
  state.stats.sold += count;
  state.message = `Sold ${count} crop${count > 1 ? 's' : ''} at the market for ${earned} coins!`;
  return null;
}

// End the day: crops drink and grow, weather rolls, prices drift, seasons turn.
export function endDay(state) {
  const season = seasonOf(state.day);
  const growth = season.id === 'winter' ? WINTER_GROWTH : 1;
  let grew = 0;
  let stalled = 0;
  for (const plot of state.plots) {
    if (!plot.crop) continue;
    if (plot.water >= WATER_GROW_MIN) {
      plot.age += growth;
      plot.water = Math.max(0, plot.water - WATER_DAILY_DRINK);
      plot.thirstyDays = 0;
      grew++;
    } else {
      plot.thirstyDays++;
      stalled++;
    }
  }
  // Weather for tomorrow, from the seeded stream.
  state.weather = pickWeighted(state.rng, WEATHER);
  if (state.weather === 'rain') {
    for (const plot of state.plots) if (plot.tilled) plot.water = 100;
  }
  for (const id of CROP_IDS) state.market[id] = drift(state.rng, MARKET_DRIFT);
  state.day++;
  const next = seasonOf(state.day);
  let note = `Day ${state.day} — ${next.name}, ${state.weather}. ${grew} crop${grew === 1 ? '' : 's'} grew`;
  if (stalled > 0) note += `, ${stalled} stalled thirsty`;
  if (state.weather === 'rain') note += '. Rain watered every bed!';
  if (next.id !== season.id) note += ` The season turned to ${next.name}!`;
  if (state.day > GOAL_DAY) {
    state.screen = 'gameover';
    note = `Season over! You earned ${state.coins} coins.`;
  }
  state.message = note;
  state.popups = [];
  return null;
}

export function harvestCount(state) {
  return CROP_IDS.reduce((sum, id) => sum + state.inventory[id], 0);
}

export function goalReached(state) {
  return state.coins >= GOAL_COINS;
}

export function applyTool(state, index) {
  switch (state.tool) {
    case 'trowel': return till(state, index);
    case 'seed': return plant(state, index);
    case 'can': return water(state, index);
    case 'basket': return harvest(state, index);
    case 'hand': return inspect(state, index);
    default: return null;
  }
}
