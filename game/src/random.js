// Sunpatch Garden — seeded random numbers (mulberry32).
// One clear job: every random choice in the game comes from a seeded stream,
// so a fixed seed replays the same weather, prices and drift, run after run.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick one entry from a weighted table [{id, chance}] using the stream.
export function pickWeighted(rng, table) {
  let r = rng();
  for (const entry of table) {
    if (r < entry.chance) return entry.id;
    r -= entry.chance;
  }
  return table[table.length - 1].id;
}

// A small drift in [-amount, +amount], for market prices.
export function drift(rng, amount) {
  return 1 + (rng() * 2 - 1) * amount;
}
