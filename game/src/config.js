// Sunpatch Garden — crop, season and economy tuning.
// One clear job: every number the game balances on lives here, so the
// rest of the code never hard-codes a price, a growth time or a season.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// Four seasons, ten days each. The season's calendar on screen is built
// from this table, and a crop's favourite season comes from its own row.
export const SEASONS = [
  { name: 'Spring', days: 10, colour: '#7ec850', light: '#bfe8a0' },
  { name: 'Summer', days: 10, colour: '#f2b705', light: '#ffe08a' },
  { name: 'Autumn', days: 10, colour: '#e07b39', light: '#f7b98a' },
  { name: 'Winter', days: 10, colour: '#7fb3d5', light: '#cfe6f5' },
];
export const DAYS_PER_SEASON = 10;
export const TOTAL_DAYS = SEASONS.length * DAYS_PER_SEASON; // 40
export const GOAL_COINS = 750;

// A crop: how many watered days it needs, what it costs, what it sells
// for, how many it yields, and the season that rewards planting it.
export const CROPS = [
  {
    id: 'lettuce', name: 'Lettuce', key: '1', season: 0,
    days: 2, cost: 4, sell: 9, yield: 2,
    leaf: '#5da83c', fruit: '#8fd45e', shape: 'leafy',
    blurb: 'Quick spring green. Grows fast, sells small.',
  },
  {
    id: 'strawberry', name: 'Strawberry', key: '2', season: 0,
    days: 3, cost: 8, sell: 14, yield: 2,
    leaf: '#3f8f2f', fruit: '#e33e5a', shape: 'berry',
    blurb: 'Sweet spring berries. Worth the wait.',
  },
  {
    id: 'tomato', name: 'Tomato', key: '3', season: 1,
    days: 3, cost: 10, sell: 18, yield: 3,
    leaf: '#2f7d2a', fruit: '#e2483a', shape: 'round',
    blurb: 'Summer classic. Three fat fruit per plant.',
  },
  {
    id: 'sunflower', name: 'Sunflower', key: '4', season: 1,
    days: 4, cost: 12, sell: 22, yield: 2,
    leaf: '#4c8a35', fruit: '#ffc93c', shape: 'tall',
    blurb: 'Tall summer gold. Slow, but it pays.',
  },
  {
    id: 'pumpkin', name: 'Pumpkin', key: '5', season: 2,
    days: 5, cost: 16, sell: 34, yield: 2,
    leaf: '#3e7a2c', fruit: '#ef7d1a', shape: 'big',
    blurb: 'Autumn heavyweight. The biggest payout.',
  },
  {
    id: 'carrot', name: 'Carrot', key: '6', season: 2,
    days: 3, cost: 9, sell: 16, yield: 3,
    leaf: '#57a047', fruit: '#f08a24', shape: 'root',
    blurb: 'Autumn roots. Hardy, three per plant.',
  },
  {
    id: 'kale', name: 'Kale', key: '7', season: 3,
    days: 4, cost: 11, sell: 20, yield: 2,
    leaf: '#2e6b3a', fruit: '#7cc46a', shape: 'leafy',
    blurb: 'Winter survivor. Grows when nothing else will.',
  },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

// The garden: 4 beds across, 3 down.
export const GRID_COLS = 4;
export const GRID_ROWS = 3;
export const PLOT_COUNT = GRID_COLS * GRID_ROWS;

// Soil: one watering adds this much moisture; a day drinks one.
// Watering once therefore carries a plot through two days.
export const WATER_PER_CAN = 2;
export const DRY_DAYS_TO_WILT = 3;

export const START_COINS = 40;
export const START_SEEDS = { lettuce: 3, strawberry: 1 };

// A plot grows one point per watered day; in its own season it grows
// one bonus point on alternate days, so the season really matters.
export function seasonOfDay(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function seasonName(day) {
  return SEASONS[seasonOfDay(day)].name;
}
