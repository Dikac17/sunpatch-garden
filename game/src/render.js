// Sunpatch Garden — everything the player sees.
// One clear job: draw the whole game on the canvas from the state —
// the top bar with the season calendar, the side panel with tools,
// seeds and the harvest basket, the beds with their crops at every
// stage of growth, and the title and ending screens. No game rules here.

import {
  CANVAS_W, CANVAS_H, CROPS, CROP_BY_ID, DAYS_PER_SEASON, GOAL_COINS,
  GRID_COLS, GRID_ROWS, SEASONS, TOTAL_DAYS, seasonOfDay, dayInSeason,
} from './config.js';
import { basketValue, cropOf, goalProgress, isReady, stageOf } from './state.js';

// ---- layout (shared with input.js through these helpers) ----
export const TOP_H = 72;
export const PANEL_X = 16;
export const PANEL_W = 284;
export const GARDEN_X = 316;
export const GARDEN_Y = 84;
export const GARDEN_W = 948;
export const GARDEN_H = 596;
export const PLOT_GAP = 16;
export const PLOT_W = (GARDEN_W - (GRID_COLS - 1) * PLOT_GAP) / GRID_COLS;
export const PLOT_H = (GARDEN_H - (GRID_ROWS - 1) * PLOT_GAP) / GRID_ROWS;
export const BOTTOM_Y = 692;

export function plotRect(col, row) {
  return {
    x: GARDEN_X + col * (PLOT_W + PLOT_GAP),
    y: GARDEN_Y + row * (PLOT_H + PLOT_GAP),
    w: PLOT_W, h: PLOT_H,
  };
}
export function toolButtonRect(i) { return { x: PANEL_X + 8 + i * 92, y: 116, w: 84, h: 60 }; }
export function seedRowRect(i) { return { x: PANEL_X + 8, y: 230 + i * 38, w: PANEL_W - 16, h: 36 }; }
export function sellButtonRect() { return { x: PANEL_X + 8, y: 628, w: PANEL_W - 16, h: 40 }; }
export function endDayButtonRect() { return { x: CANVAS_W - 216, y: BOTTOM_Y + 34, w: 200, h: 46 }; }
export function muteButtonRect() { return { x: CANVAS_W - 52, y: 14, w: 36, h: 36 }; }

// ---- tiny drawing helpers ----
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = '#fff8e7', stroke = '#c9a86a') {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}
function text(ctx, s, x, y, size, colour, weight = '700', align = 'left') {
  ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}
function ellipse(ctx, x, y, rx, ry, colour) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
}
function leaf(ctx, x, y, len, angle, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, len * 0.28, len / 2, 0, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.restore();
}

// A watering can, drawn from shapes. Shown in the toolbar, in the
// player's hand at the cursor, and on the title screen.
export function drawWateringCan(ctx, x, y, scale, tilt = -0.25) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#5b8dd9'; // body
  rr(ctx, -26, -16, 52, 34, 10);
  ctx.fill();
  ctx.fillStyle = '#4a7bc2';
  rr(ctx, -26, 8, 52, 10, 5);
  ctx.fill();
  ctx.strokeStyle = '#3d6aa8'; // spout
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(24, -6);
  ctx.quadraticCurveTo(48, -14, 52, -30);
  ctx.stroke();
  ctx.fillStyle = '#7fb3e8'; // rose head
  ctx.beginPath();
  ctx.arc(53, -33, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d6aa8'; // handle
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-24, -12);
  ctx.quadraticCurveTo(-44, -16, -42, 6);
  ctx.stroke();
  ctx.restore();
}

function drawDroplets(ctx, x, y, t) {
  ctx.fillStyle = 'rgba(80,160,255,0.85)';
  for (let i = 0; i < 5; i++) {
    const dx = ((i * 37 + t * 40) % 60) - 30;
    const dy = ((i * 53 + t * 90) % 46);
    ctx.beginPath();
    ctx.arc(x + dx, y + 6 + dy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- plants: one recognisable drawing per crop and stage ----
function drawPlant(ctx, crop, stage, cx, baseY, s, wilted, t) {
  const sway = Math.sin(t / 500 + cx) * 1.5;
  ctx.save();
  ctx.translate(cx + sway, baseY);
  ctx.scale(s, s);
  if (wilted) {
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(-8, -26);
    ctx.moveTo(0, 0); ctx.lineTo(9, -22);
    ctx.moveTo(0, 0); ctx.lineTo(2, -30);
    ctx.stroke();
    text(ctx, 'wilted!', 0, -38, 13, '#7a5a20', '700', 'center');
    ctx.restore();
    return;
  }
  if (stage === 0) {
    leaf(ctx, -6, -4, 16, -0.5, crop.leaf);
    leaf(ctx, 6, -4, 16, 0.5, crop.leaf);
    ctx.restore();
    return;
  }
  const tall = crop.shape === 'tall' ? 1.7 : 1;
  // stem
  ctx.strokeStyle = '#3d7a2e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(4, -26 * tall, 0, -44 * tall);
  ctx.stroke();
  if (stage === 1) {
    leaf(ctx, -8, -16, 20, -0.9, crop.leaf);
    leaf(ctx, 8, -20, 20, 0.9, crop.leaf);
    leaf(ctx, 0, -30, 18, 0, crop.leaf);
    ctx.restore();
    return;
  }
  // stage 2 and 3: the grown plant, fruit only when ready (stage 3)
  const fruit = stage === 3;
  if (crop.shape === 'leafy') {
    for (let i = 0; i < 6; i++) {
      leaf(ctx, 0, -8, 34, -1.2 + i * 0.48, i % 2 ? crop.leaf : crop.fruit);
    }
    if (fruit) { ellipse(ctx, 0, -14, 12, 9, crop.fruit); }
  } else if (crop.shape === 'berry') {
    leaf(ctx, -14, -14, 26, -0.8, crop.leaf);
    leaf(ctx, 14, -14, 26, 0.8, crop.leaf);
    leaf(ctx, 0, -26, 26, 0, crop.leaf);
    if (fruit) {
      ellipse(ctx, -12, -8, 7, 8, crop.fruit);
      ellipse(ctx, 12, -10, 7, 8, crop.fruit);
      ellipse(ctx, 0, -4, 7, 8, crop.fruit);
    }
  } else if (crop.shape === 'round') {
    leaf(ctx, -16, -18, 24, -0.9, crop.leaf);
    leaf(ctx, 16, -18, 24, 0.9, crop.leaf);
    leaf(ctx, 0, -34, 22, 0, crop.leaf);
    if (fruit) {
      ellipse(ctx, -14, -8, 11, 11, crop.fruit);
      ellipse(ctx, 13, -6, 11, 11, crop.fruit);
      ellipse(ctx, 0, -16, 10, 10, crop.fruit);
    }
  } else if (crop.shape === 'tall') {
    leaf(ctx, -12, -30, 26, -1.0, crop.leaf);
    leaf(ctx, 12, -34, 26, 1.0, crop.leaf);
    ellipse(ctx, 0, -58, 26, 26, '#7a4a12');
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ellipse(ctx, Math.cos(a) * 26, -58 + Math.sin(a) * 26, 9, 5, crop.fruit);
    }
    ellipse(ctx, 0, -58, 15, 15, '#6b3d0e');
  } else if (crop.shape === 'big') {
    leaf(ctx, -22, -12, 30, -0.9, crop.leaf);
    leaf(ctx, 22, -12, 30, 0.9, crop.leaf);
    leaf(ctx, 0, -26, 28, 0, crop.leaf);
    if (fruit) {
      ellipse(ctx, -18, -4, 16, 13, crop.fruit);
      ellipse(ctx, 16, -4, 16, 13, crop.fruit);
      ctx.strokeStyle = '#c85f0e';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-18, -17); ctx.lineTo(-18, 9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(16, -17); ctx.lineTo(16, 9); ctx.stroke();
    }
  } else { // root
    leaf(ctx, -10, -14, 26, -0.7, crop.leaf);
    leaf(ctx, 10, -14, 26, 0.7, crop.leaf);
    leaf(ctx, 0, -22, 26, 0, crop.leaf);
    if (fruit) {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.moveTo(-8, -4); ctx.lineTo(8, -4); ctx.lineTo(0, 16);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-16, -2); ctx.lineTo(-4, -2); ctx.lineTo(-10, 12);
      ctx.closePath(); ctx.fill();
    }
  }
  if (fruit) {
    // ready sparkle
    const tw = 0.5 + 0.5 * Math.sin(t / 180);
    ctx.fillStyle = `rgba(255,255,180,${0.5 + 0.4 * tw})`;
    ctx.font = '16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('✦', 30, -52);
    ctx.fillText('✦', -32, -40);
  }
  ctx.restore();
}

// ---- the garden beds ----
function drawPlot(ctx, state, col, row, t) {
  const r = plotRect(col, row);
  const plot = state.plots[row * GRID_COLS + col];
  const hovered = state.hover && state.hover.col === col && state.hover.row === row;
  const cursorHere = state.cursor.col === col && state.cursor.row === row;
  const soil = plot.moisture > 0 ? '#6b4a2f' : '#8a6238';
  rr(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.fillStyle = soil;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = hovered ? '#ffd94d' : '#5d3f24';
  ctx.stroke();
  // tilled rows
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 3;
  for (let i = 1; i <= 3; i++) {
    const y = r.y + (r.h / 4) * i;
    ctx.beginPath(); ctx.moveTo(r.x + 14, y); ctx.lineTo(r.x + r.w - 14, y); ctx.stroke();
  }
  if (plot.moisture > 0) {
    ctx.fillStyle = 'rgba(90,160,255,0.25)';
    rr(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 10);
    ctx.fill();
  }
  if (plot.crop) {
    const crop = cropOf(plot);
    drawPlant(ctx, crop, stageOf(plot), r.x + r.w / 2, r.y + r.h - 26, 1.15, plot.wilted, t);
    text(ctx, crop.name, r.x + r.w / 2, r.y + 24, 15, '#fff', '800', 'center');
    const label = plot.wilted ? 'WILTED — shovel it out'
      : isReady(plot) ? 'READY — click to harvest!'
      : plot.moisture > 0 ? `growing · ${crop.days - plot.points}d left`
      : 'THIRSTY — water it!';
    text(ctx, label, r.x + r.w / 2, r.y + r.h - 6, 12, plot.moisture > 0 && !isReady(plot) ? '#ffe9a8' : '#ffd94d', '700', 'center');
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '700 15px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('empty bed', r.x + r.w / 2, r.y + r.h / 2 - 4);
    ctx.font = '400 12px Arial';
    ctx.fillText('pick a seed, then click', r.x + r.w / 2, r.y + r.h / 2 + 16);
  }
  if (cursorHere) {
    rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 16);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// ---- top bar: title, coins, goal, and the season calendar ----
function drawTopBar(ctx, state) {
  ctx.fillStyle = '#2e5d23';
  ctx.fillRect(0, 0, CANVAS_W, TOP_H);
  ctx.fillStyle = '#3a7030';
  ctx.fillRect(0, TOP_H - 6, CANVAS_W, 6);
  text(ctx, '🌻 SUNPATCH GARDEN', 16, 44, 24, '#ffe9a8', '800');
  // coins
  panel(ctx, 340, 12, 150, 48, '#fff8e7', '#c9a86a');
  text(ctx, '🪙', 354, 44, 24, '#000', '400');
  text(ctx, `${state.coins} coins`, 382, 43, 20, '#5d3f24', '800');
  // goal progress
  const prog = goalProgress(state);
  text(ctx, `Season goal: ${GOAL_COINS} coins by end of Winter`, 505, 30, 13, '#d9f0c0', '700');
  rr(ctx, 505, 38, 210, 14, 7);
  ctx.fillStyle = '#1d4218';
  ctx.fill();
  rr(ctx, 505, 38, Math.max(8, 210 * prog), 14, 7);
  ctx.fillStyle = prog >= 1 ? '#ffd94d' : '#8fd45e';
  ctx.fill();
  text(ctx, `${Math.round(prog * 100)}%`, 723, 51, 13, '#ffffff', '800');
  // season calendar: 40 day cells in four season bands
  const calX = 770;
  const cell = 10;
  const gap = 1;
  text(ctx, `Day ${state.day} of ${TOTAL_DAYS} · ${SEASONS[seasonOfDay(state.day)].name} ${dayInSeason(state.day)}`, calX, 24, 11, '#d9f0c0', '800');
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    const s = seasonOfDay(d);
    const x = calX + (d - 1) * (cell + gap);
    const y = 30;
    ctx.fillStyle = SEASONS[s].colour;
    rr(ctx, x, y, cell, cell, 2);
    ctx.fill();
    if (d === state.day) {
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      rr(ctx, x - 2, y - 2, cell + 4, cell + 4, 3);
      ctx.stroke();
    }
  }
  // season labels under the bands
  SEASONS.forEach((s, i) => {
    const x = calX + i * DAYS_PER_SEASON * (cell + gap);
    text(ctx, s.name, x, 62, 10, s.light, '700');
  });
  // mute button
  const m = muteButtonRect();
  panel(ctx, m.x, m.y, m.w, m.h, state.muted ? '#e8d9b0' : '#fff8e7', '#c9a86a');
  text(ctx, state.muted ? '🔇' : '🔊', m.x + 18, m.y + 25, 18, '#5d3f24', '400', 'center');
}

// ---- left panel: tools, seed shop, harvest basket ----
function drawSidePanel(ctx, state) {
  panel(ctx, PANEL_X, GARDEN_Y, PANEL_W, GARDEN_H);
  text(ctx, 'TOOLS', PANEL_X + 16, GARDEN_Y + 24, 14, '#5d3f24', '800');
  const tools = [
    { id: 'can', label: 'Watering can', key: 'C', icon: 'can' },
    { id: 'hand', label: 'Harvest hand', key: 'H', icon: '✋' },
    { id: 'shovel', label: 'Shovel', key: 'X', icon: '⛏️' },
  ];
  tools.forEach((tool, i) => {
    const r = toolButtonRect(i);
    const active = state.tool === tool.id;
    panel(ctx, r.x, r.y, r.w, r.h, active ? '#ffe9a8' : '#fdf3d8', active ? '#e07b39' : '#c9a86a');
    if (tool.icon === 'can') drawWateringCan(ctx, r.x + 42, r.y + 28, 0.75);
    else text(ctx, tool.icon, r.x + 42, r.y + 32, 26, '#5d3f24', '400', 'center');
    text(ctx, tool.label, r.x + 42, r.y + 53, 10, '#5d3f24', '700', 'center');
    text(ctx, `[${tool.key}]`, r.x + r.w - 6, r.y + 14, 10, '#a08050', '700', 'right');
  });
  // Short one-line status: the full instruction lives in the bottom bar.
  text(ctx, state.tool === 'can' ? '💧 Watering can in hand'
    : state.tool === 'hand' ? '✋ Harvest hand — pick ripe crops'
    : state.tool === 'shovel' ? '⛏️ Shovel — clear a bed'
    : `🌱 ${CROP_BY_ID[selectedSeedId(state)].name} seed in hand`,
  PANEL_X + 16, 194, 12, '#7a5a20', '700');
  // seed shop
  text(ctx, 'SEED SHOP  (keys 1–7)', PANEL_X + 16, 222, 14, '#5d3f24', '800');
  CROPS.forEach((crop, i) => {
    const r = seedRowRect(i);
    const owned = state.seeds[crop.id] ?? 0;
    const active = state.tool === `seed:${crop.id}`;
    const inSeason = crop.season === seasonOfDay(state.day);
    panel(ctx, r.x, r.y, r.w, r.h, active ? '#ffe9a8' : '#fdf3d8', active ? '#e07b39' : '#c9a86a');
    ellipse(ctx, r.x + 18, r.y + 18, 9, 9, crop.fruit);
    text(ctx, crop.name + (inSeason ? ' ★ in season' : ''), r.x + 34, r.y + 15, 13, '#5d3f24', '800');
    text(ctx, `${crop.days}d · ${SEASONS[crop.season].name} · sells ${crop.sell}c`, r.x + 34, r.y + 31, 10, '#7a5a20', '700');
    text(ctx, `${crop.cost}c`, r.x + r.w - 10, r.y + 15, 13, '#5d3f24', '800', 'right');
    text(ctx, `×${owned} owned`, r.x + r.w - 10, r.y + 31, 10, owned > 0 ? '#2f7d2a' : '#b0552f', '800', 'right');
  });
  // harvest basket
  const basketY = 516;
  text(ctx, 'HARVEST BASKET', PANEL_X + 16, basketY, 14, '#5d3f24', '800');
  const entries = Object.entries(state.basket).filter(([, n]) => n > 0);
  if (entries.length === 0) {
    text(ctx, 'Nothing harvested yet.', PANEL_X + 16, basketY + 26, 12, '#a08050', '400');
  } else {
    entries.slice(0, 4).forEach(([id, n], i) => {
      const crop = CROP_BY_ID[id];
      const y = basketY + 22 + i * 20;
      ellipse(ctx, PANEL_X + 26, y - 4, 7, 7, crop.fruit);
      text(ctx, `${crop.name} ×${n}`, PANEL_X + 40, y, 13, '#5d3f24', '700');
      text(ctx, `${n * crop.sell}c`, PANEL_X + PANEL_W - 16, y, 13, '#2f7d2a', '800', 'right');
    });
    if (entries.length > 4) {
      text(ctx, `…and ${entries.length - 4} more`, PANEL_X + 40, basketY + 22 + 4 * 20, 12, '#a08050', '400');
    }
  }
  const sell = sellButtonRect();
  const value = basketValue(state);
  panel(ctx, sell.x, sell.y, sell.w, sell.h, value > 0 ? '#8fd45e' : '#e8dcc2', '#5d3f24');
  text(ctx, value > 0 ? `SELL ALL — ${value} coins` : 'SELL ALL — basket empty', sell.x + sell.w / 2, sell.y + 26, 15, value > 0 ? '#1d4218' : '#a08050', '800', 'center');
}

// ---- bottom bar: message, hints, end day ----
function drawBottomBar(ctx, state) {
  panel(ctx, GARDEN_X, BOTTOM_Y, GARDEN_W, CANVAS_H - BOTTOM_Y - 12, '#fff8e7', '#c9a86a');
  text(ctx, state.message, GARDEN_X + 16, BOTTOM_Y + 28, 15, '#5d3f24', '700');
  text(ctx, 'Click a bed or use arrow keys + Enter · 1–7 seeds · C can · H hand · X shovel · N end day · M mute',
    GARDEN_X + 16, BOTTOM_Y + 52, 12, '#a08050', '400');
  const btn = endDayButtonRect();
  panel(ctx, btn.x, btn.y, btn.w, btn.h, '#e07b39', '#a34d16');
  text(ctx, `END DAY ${state.day} →`, btn.x + btn.w / 2, btn.y + 30, 16, '#ffffff', '800', 'center');
}

// ---- title and ending screens ----
function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(20,40,16,0.82)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, 240, 90, 800, 620, '#fff8e7', '#c9a86a');
  drawWateringCan(ctx, 640, 190, 1.6, -0.2 + Math.sin(t / 600) * 0.05);
  text(ctx, 'SUNPATCH GARDEN', 640, 280, 54, '#2e5d23', '800', 'center');
  text(ctx, 'Grow a garden, season by season, and earn 750 coins before Winter ends.',
    640, 318, 17, '#7a5a20', '700', 'center');
  const lines = [
    '🌱  Pick a seed in the shop (keys 1–7), click an empty bed to plant it.',
    '💧  Water it with the watering can — moist soil carries it for two days.',
    '☀️  Crops grow faster in their own season. Watch the season calendar up top.',
    '🧺  Harvest ripe crops with the hand, then sell the basket for coins.',
    '🥀  A bed left dry for 3 days wilts — shovel it out and start again.',
    '🏆  Earn 750 coins by the end of Day 40 to win the season.',
  ];
  lines.forEach((line, i) => text(ctx, line, 300, 372 + i * 34, 16, '#5d3f24', '700'));
  const pulse = 0.65 + 0.35 * Math.sin(t / 300);
  ctx.globalAlpha = pulse;
  panel(ctx, 440, 600, 400, 56, '#e07b39', '#a34d16');
  text(ctx, 'CLICK OR PRESS ENTER TO PLAY', 640, 635, 18, '#ffffff', '800', 'center');
  ctx.globalAlpha = 1;
}

function drawEnding(ctx, state) {
  const won = state.screen === 'won';
  ctx.fillStyle = 'rgba(20,40,16,0.82)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, 290, 170, 700, 440, '#fff8e7', '#c9a86a');
  text(ctx, won ? '🎉 THE GARDEN THRIVES!' : '🥀 SEASON OVER', 640, 260, 44, won ? '#2e7d2a' : '#a34d16', '800', 'center');
  text(ctx, won
    ? `You earned ${state.coins + basketValue(state)} coins — the ${GOAL_COINS}-coin goal is beaten!`
    : `You finished with ${state.coins + basketValue(state)} coins — short of the ${GOAL_COINS}-coin goal.`,
  640, 312, 18, '#5d3f24', '700', 'center');
  const rows = [
    ['Days played', `${state.stats.daysPlayed}`],
    ['Seeds planted', `${state.stats.planted}`],
    ['Beds watered', `${state.stats.watered}`],
    ['Crops harvested', `${state.stats.harvested}`],
    ['Crops sold', `${state.stats.sold}`],
    ['Coins earned', `${state.earned}`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 420, 360 + i * 30, 16, '#7a5a20', '700');
    text(ctx, v, 860, 360 + i * 30, 16, '#2e5d23', '800', 'right');
  });
  text(ctx, 'Press R or click to play again', 640, 566, 16, '#a08050', '700', 'center');
}

// ---- the whole frame ----
export function drawGame(ctx, state, t) {
  // sky + grass
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#bfe3ff');
  sky.addColorStop(0.45, '#d8f0c0');
  sky.addColorStop(1, '#a8d18a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // sun + clouds
  ellipse(ctx, 1180, 60, 34, 34, '#ffd94d');
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ellipse(ctx, 180, 60, 60, 18, 'rgba(255,255,255,0.85)');
  ellipse(ctx, 700, 44, 70, 16, 'rgba(255,255,255,0.85)');
  // garden ground
  ctx.fillStyle = '#7fae62';
  rr(ctx, GARDEN_X - 12, GARDEN_Y - 12, GARDEN_W + 24, GARDEN_H + 24, 18);
  ctx.fill();

  drawTopBar(ctx, state);
  drawSidePanel(ctx, state);
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) drawPlot(ctx, state, col, row, t);
  }
  drawBottomBar(ctx, state);

  // the watering can in the player's hand, at the mouse or the cursor
  if (state.screen === 'play' && state.tool === 'can' && state.mouse.x >= 0) {
    drawWateringCan(ctx, state.mouse.x, state.mouse.y - 14, 0.85);
    if (state.hover) {
      const r = plotRect(state.hover.col, state.hover.row);
      drawDroplets(ctx, r.x + r.w / 2, r.y + 20, t / 1000);
    }
  }

  if (state.screen === 'title') drawTitle(ctx, state, t);
  if (state.screen === 'won' || state.screen === 'lost') drawEnding(ctx, state);
}

function selectedSeedId(state) {
  return state.tool.startsWith('seed:') ? state.tool.slice(5) : null;
}
