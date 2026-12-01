// Sunpatch Garden — the garden's state and its rules.
// One clear job: hold the whole game state in one plain object and
// implement every rule that changes it (plant, water, harvest, buy,
// sell, end the day). Nothing here draws anything or listens to input.

import {
  CROPS, CROP_BY_ID, DAYS_PER_SEASON, DRY_DAYS_TO_WILT, GOAL_COINS,
  GRID_COLS, PLOT_COUNT, SEASONS, START_COINS, START_SEEDS, TOTAL_DAYS,
  WATER_PER_CAN, seasonOfDay,
} from './config.js';

export function emptyPlot() {
  return { crop: null, points: 0, moisture: 0, dryDays: 0, wilted: false };
}

export function newGame() {
  return {
    screen: 'title', // title | play | won | lost
    day: 1,
    coins: START_COINS,
    earned: 0, // coins earned from selling, ever (the score)
    seeds: { ...START_SEEDS },
    basket: {}, // crop id -> harvested count waiting to be sold
    plots: Array.from({ length: PLOT_COUNT }, emptyPlot),
    tool: 'can', // can | hand | shovel | seed:<id>
    cursor: { col: 1, row: 1 },
    message: 'Welcome to Sunpatch Garden! Pick a seed, plant it, keep it watered.',
    log: [],
    muted: false,
    stats: { planted: 0, watered: 0, harvested: 0, sold: 0, daysPlayed: 0 },
    hover: null, // {col,row} the mouse is over, or null
    mouse: { x: -1, y: -1 },
  };
}

export function cropOf(plot) {
  return plot.crop ? CROP_BY_ID[plot.crop] : null;
}

// 0 sprout, 1 young, 2 grown, 3 ready to pick.
export function stageOf(plot) {
  const crop = cropOf(plot);
  if (!crop || plot.wilted) return 0;
  if (plot.points >= crop.days) return 3;
  return Math.min(2, Math.floor((plot.points / crop.days) * 3));
}

export function isReady(plot) {
  return cropOf(plot) && !plot.wilted && plot.points >= cropOf(plot).days;
}

export function isInSeason(crop, day) {
  return crop.season === seasonOfDay(day);
}

export function selectedSeedId(state) {
  return state.tool.startsWith('seed:') ? state.tool.slice(5) : null;
}

function say(state, text) {
  state.message = text;
  state.log.unshift(`Day ${state.day}: ${text}`);
  if (state.log.length > 5) state.log.length = 5;
}

export function plotAt(state, col, row) {
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= 3) return null;
  return state.plots[row * GRID_COLS + col];
}

export function plantSeed(state, col, row) {
  const plot = plotAt(state, col, row);
  const seedId = selectedSeedId(state);
  if (!plot || !seedId) return false;
  const crop = CROP_BY_ID[seedId];
  if (plot.crop) { say(state, 'That bed is already planted.'); return false; }
  if ((state.seeds[seedId] ?? 0) <= 0) {
    say(state, `No ${crop.name} seeds left — buy more in the shop.`);
    return false;
  }
  state.seeds[seedId] -= 1;
  plot.crop = seedId;
  plot.points = 0;
  plot.moisture = 0;
  plot.dryDays = 0;
  plot.wilted = false;
  state.stats.planted += 1;
  const bonus = isInSeason(crop, state.day)
    ? `${crop.name} loves ${SEASONS[crop.season].name} — it will grow faster here.`
    : `${crop.name} is out of season and will grow slowly.`;
  say(state, `Planted ${crop.name}. ${bonus}`);
  return true;
}

export function waterPlot(state, col, row) {
  const plot = plotAt(state, col, row);
  if (!plot) return false;
  if (!plot.crop) { say(state, 'Nothing planted in that bed to water.'); return false; }
  if (plot.wilted) { say(state, 'That plant has wilted. Shovel it out and replant.'); return false; }
  if (plot.moisture >= WATER_PER_CAN) { say(state, 'That bed is already soaked.'); return false; }
  plot.moisture = WATER_PER_CAN;
  plot.dryDays = 0;
  state.stats.watered += 1;
  say(state, `Watered the ${cropOf(plot).name}. Moist soil carries it for two days.`);
  return true;
}

export function harvestPlot(state, col, row) {
  const plot = plotAt(state, col, row);
  if (!plot) return false;
  if (!plot.crop) { say(state, 'Nothing to pick in that bed.'); return false; }
  if (plot.wilted) { say(state, 'It wilted. Shovel it out first.'); return false; }
  if (!isReady(plot)) {
    const crop = cropOf(plot);
    say(state, `${crop.name} is not ripe yet — ${crop.days - plot.points} watered day(s) to go.`);
    return false;
  }
  const crop = cropOf(plot);
  state.basket[crop.id] = (state.basket[crop.id] ?? 0) + crop.yield;
  state.stats.harvested += crop.yield;
  Object.assign(plot, emptyPlot());
  say(state, `Harvested ${crop.yield} ${crop.name}! Sell the basket for ${crop.sell} coins each.`);
  return true;
}

export function shovelPlot(state, col, row) {
  const plot = plotAt(state, col, row);
  if (!plot || !plot.crop) return false;
  const name = cropOf(plot).name;
  Object.assign(plot, emptyPlot());
  say(state, `Cleared the ${name} bed. Fresh soil, ready to plant.`);
  return true;
}

export function buySeed(state, cropId) {
  const crop = CROP_BY_ID[cropId];
  if (!crop) return false;
  if (state.coins < crop.cost) {
    say(state, `Not enough coins for ${crop.name} seeds (${crop.cost}c). Sell some harvest first.`);
    return false;
  }
  state.coins -= crop.cost;
  state.seeds[cropId] = (state.seeds[cropId] ?? 0) + 1;
  say(state, `Bought 1 ${crop.name} seed for ${crop.cost} coins.`);
  return true;
}

export function sellBasket(state) {
  let total = 0;
  let count = 0;
  for (const [id, n] of Object.entries(state.basket)) {
    if (n <= 0) continue;
    total += n * CROP_BY_ID[id].sell;
    count += n;
    state.stats.sold += n;
  }
  if (count === 0) { say(state, 'The basket is empty — harvest something first.'); return 0; }
  state.basket = {};
  state.coins += total;
  state.earned += total;
  say(state, `Sold ${count} vegetables for ${total} coins!`);
  return total;
}

export function basketValue(state) {
  return Object.entries(state.basket)
    .reduce((sum, [id, n]) => sum + n * CROP_BY_ID[id].sell, 0);
}

// One day passes: watered plants grow, dry ones stall and may wilt,
// the season rolls on, and the game ends at the last day.
export function endDay(state) {
  for (const plot of state.plots) {
    if (!plot.crop || plot.wilted) continue;
    const crop = cropOf(plot);
    if (plot.moisture > 0) {
      plot.moisture -= 1;
      plot.points += 1;
      // In-season bonus: an extra point on alternate watered days.
      if (isInSeason(crop, state.day) && plot.points % 2 === 1) plot.points += 1;
      plot.dryDays = 0;
    } else {
      plot.dryDays += 1;
      if (plot.dryDays >= DRY_DAYS_TO_WILT) plot.wilted = true;
    }
  }
  state.stats.daysPlayed += 1;
  if (state.day >= TOTAL_DAYS) {
    const worth = state.coins + basketValue(state);
    state.screen = worth >= GOAL_COINS ? 'won' : 'lost';
    state.message = state.screen === 'won'
      ? `The season ends — ${worth} coins! Sunpatch Garden thrives!`
      : `The season ends — ${worth} coins, short of the ${GOAL_COINS} goal.`;
    return;
  }
  state.day += 1;
  const season = SEASONS[seasonOfDay(state.day)];
  const dayIn = ((state.day - 1) % DAYS_PER_SEASON) + 1;
  say(state, dayIn === 1
    ? `${season.name} has arrived! Plant what the new season rewards.`
    : `Day ${state.day} — ${season.name}. Water what you planted.`);
}

export function goalProgress(state) {
  return Math.min(1, (state.coins + basketValue(state)) / GOAL_COINS);
}
