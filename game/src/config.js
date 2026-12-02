// Sunpatch Garden — game constants: crops, seasons, layout, economy.
// One clear job: every number the game balances on lives here, nowhere else.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// Layout: top bar, left tool panel, garden beds, right market panel, bottom hint.
export const TOP_H = 64;
export const LEFT_W = 208;
export const RIGHT_W = 212;
export const BOTTOM_H = 36;
export const GARDEN_X = LEFT_W + 12;
export const GARDEN_Y = TOP_H + 14;
export const GARDEN_W = CANVAS_W - LEFT_W - RIGHT_W - 24;
export const GARDEN_H = CANVAS_H - TOP_H - BOTTOM_H - 28;

export const COLS = 4;
export const ROWS = 3;
export const PLOTS = COLS * ROWS;

export const DAYS_PER_SEASON = 10;
export const GOAL_DAY = 40;
export const GOAL_COINS = 500;
export const START_COINS = 60;

export const SEASONS = [
  { id: 'spring', name: 'Spring', color: '#8fd694', sky: '#bfe8c9', bonus: { moonberry: 2.0, sunpetal: 1.5 } },
  { id: 'summer', name: 'Summer', color: '#ffd166', sky: '#ffe9a8', bonus: { tomato: 1.5, pumpkin: 1.5 } },
  { id: 'autumn', name: 'Autumn', color: '#f4a261', sky: '#ffd9b0', bonus: { pumpkin: 2.0, carrot: 1.5 } },
  { id: 'winter', name: 'Winter', color: '#a8d8ea', sky: '#d8ecf5', bonus: { carrot: 1.5 } },
];

// Growth is halved in winter; every other season grows at full speed.
export const WINTER_GROWTH = 0.5;

export const CROPS = {
  sunpetal:  { name: 'Sunpetal',  cost: 5,  growDays: 2, sell: 12, color: '#ffd93b', dark: '#c9a227', emoji: '🌻', blurb: 'Fast and sunny. Ready in 2 days.' },
  moonberry: { name: 'Moonberry', cost: 10, growDays: 3, sell: 30, color: '#b388eb', dark: '#7b4bc4', emoji: '🫐', blurb: 'Rare night berries. Spring loves them.' },
  carrot:    { name: 'Carrot',    cost: 8,  growDays: 3, sell: 20, color: '#ff8c42', dark: '#d96a1e', emoji: '🥕', blurb: 'Steady and sweet. Autumn bonus.' },
  tomato:    { name: 'Tomato',    cost: 12, growDays: 4, sell: 32, color: '#ef476f', dark: '#c22e52', emoji: '🍅', blurb: 'Juicy and thirsty. Summer bonus.' },
  pumpkin:   { name: 'Pumpkin',   cost: 15, growDays: 5, sell: 55, color: '#f4842b', dark: '#c25e10', emoji: '🎃', blurb: 'Slow giant. Worth the wait.' },
};
export const CROP_IDS = ['sunpetal', 'moonberry', 'carrot', 'tomato', 'pumpkin'];

export const TOOLS = [
  { id: 'trowel', name: 'Trowel', key: '1', hint: 'Till a plot' },
  { id: 'seed',   name: 'Seeds',  key: '2', hint: 'Plant the chosen crop' },
  { id: 'can',    name: 'Water',  key: '3', hint: 'Water a plot to 100%' },
  { id: 'basket', name: 'Harvest', key: '4', hint: 'Pick ripe crops' },
  { id: 'hand',   name: 'Inspect', key: '5', hint: 'Look at a plot' },
];

// A crop drinks this much water each day it grows; below the line it stalls.
export const WATER_DAILY_DRINK = 25;
export const WATER_GROW_MIN = 30;

// Weather: seeded roll each morning. Rain waters every plot to full.
export const WEATHER = [
  { id: 'sunny',  name: 'Sunny',  chance: 0.60 },
  { id: 'cloudy', name: 'Cloudy', chance: 0.25 },
  { id: 'rain',   name: 'Rain',   chance: 0.15 },
];

// Market prices drift a little every morning, ±10%.
export const MARKET_DRIFT = 0.10;

export const PALETTE = {
  skyTop: '#7ec8e3',
  soil: '#6b4226',
  soilDark: '#54331d',
  soilWet: '#4a2f1a',
  grass: '#79b264',
  grassDark: '#5d9450',
  panel: '#fff8e7',
  panelEdge: '#d9c9a3',
  ink: '#2f2a1e',
  inkSoft: '#6b5f45',
  gold: '#f2b705',
  water: '#3fa7d6',
};
