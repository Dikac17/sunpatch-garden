// Sunpatch Garden — canvas drawing. One clear job: everything the player
// SEES (top bar, tool and seed panels, garden beds, market panel, title and
// game-over screens, cursor). No game rules here — it only reads state and
// paints it. Layout is fixed constants; nothing is positioned by measuring
// text at runtime, so a screenshot always looks the same.

import {
  CANVAS_W, CANVAS_H, TOP_H, LEFT_W, RIGHT_W, BOTTOM_H,
  GARDEN_X, GARDEN_Y, GARDEN_W, GARDEN_H, COLS, ROWS,
  DAYS_PER_SEASON, GOAL_DAY, GOAL_COINS,
  SEASONS, CROPS, CROP_IDS, TOOLS, PALETTE,
} from './config.js';
import { seasonOf, dayInSeason, isMature, priceOf, seasonBonusOf, harvestCount, goalReached } from './state.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function wrapLines(ctx, s, maxWidth, font) {
  ctx.font = font;
  const words = s.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// A plant drawn as vector shapes: stem, leaves, then fruit/flowers in the
// crop's own colour. Four visible stages so growth reads at a glance.
function drawPlant(ctx, cx, baseY, size, cropId, stage, frame) {
  const crop = CROPS[cropId];
  const sway = Math.sin(frame * 0.05 + cx * 0.01) * 2;
  ctx.save();
  ctx.translate(cx + sway, baseY);
  ctx.strokeStyle = '#3e7a2e';
  ctx.lineWidth = Math.max(3, size * 0.06);
  ctx.lineCap = 'round';
  if (stage < 0.25) {
    // Sprout: two small leaves.
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -size * 0.35); ctx.stroke();
    ctx.fillStyle = '#7cc46a';
    ctx.beginPath(); ctx.ellipse(-size * 0.14, -size * 0.32, size * 0.16, size * 0.09, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(size * 0.14, -size * 0.32, size * 0.16, size * 0.09, 0.6, 0, Math.PI * 2); ctx.fill();
  } else if (stage < 0.6) {
    // Young plant: stem and leaves.
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -size * 0.7); ctx.stroke();
    ctx.fillStyle = '#5da24e';
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(side * size * 0.22, -size * 0.42, size * 0.24, size * 0.12, side * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.ellipse(0, -size * 0.72, size * 0.16, size * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  } else if (stage < 1) {
    // Growing: tall stem, big leaves, buds.
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(size * 0.08, -size * 0.5, 0, -size * 0.95); ctx.stroke();
    ctx.fillStyle = '#4c8a3f';
    for (const [dx, dy, rot] of [[-0.3, -0.45, -0.5], [0.3, -0.6, 0.5], [-0.22, -0.8, -0.4], [0.22, -0.85, 0.4]]) {
      ctx.beginPath(); ctx.ellipse(dx * size, dy * size, size * 0.26, size * 0.13, rot, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = crop.color;
    ctx.beginPath(); ctx.arc(0, -size * 1.0, size * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-size * 0.16, -size * 0.9, size * 0.08, 0, Math.PI * 2); ctx.fill();
  } else {
    // Mature: full plant, fruit in the crop's colour, sparkle.
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(size * 0.1, -size * 0.55, 0, -size * 1.0); ctx.stroke();
    ctx.fillStyle = '#3f7d33';
    for (const [dx, dy, rot] of [[-0.32, -0.5, -0.5], [0.32, -0.65, 0.5], [-0.24, -0.85, -0.4], [0.24, -0.9, 0.4]]) {
      ctx.beginPath(); ctx.ellipse(dx * size, dy * size, size * 0.28, size * 0.14, rot, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = crop.color;
    ctx.strokeStyle = crop.dark;
    ctx.lineWidth = 1.5;
    for (const [dx, dy, r] of [[-0.2, -0.72, 0.17], [0.2, -0.82, 0.17], [0, -0.55, 0.15], [-0.05, -1.02, 0.14]]) {
      ctx.beginPath(); ctx.arc(dx * size, dy * size, r * size, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // Sparkle.
    const tw = 0.5 + 0.5 * Math.sin(frame * 0.12);
    ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * tw})`;
    ctx.beginPath(); ctx.arc(size * 0.34, -size * 1.05, 3 + tw * 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawPlot(ctx, state, index, x, y, w, h, frame) {
  const plot = state.plots[index];
  const { row, col } = { row: Math.floor(index / COLS), col: index % COLS };
  void row; void col;
  // Bed: grass border, soil inside.
  ctx.fillStyle = index % 2 === 0 ? PALETTE.grass : PALETTE.grassDark;
  rr(ctx, x, y, w, h, 12); ctx.fill();
  const soilColor = plot.water > 50 ? PALETTE.soilWet : PALETTE.soil;
  ctx.fillStyle = plot.tilled ? soilColor : '#8a6b45';
  rr(ctx, x + 7, y + 7, w - 14, h - 14, 9); ctx.fill();
  if (plot.tilled) {
    // Furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
      const fy = y + 14 + ((h - 28) * i) / 4;
      ctx.beginPath(); ctx.moveTo(x + 14, fy); ctx.lineTo(x + w - 14, fy); ctx.stroke();
    }
  }
  // Label: plot number top-left, crop + age top-right.
  text(ctx, `#${index + 1}`, x + 14, y + 26, 'bold 12px Trebuchet MS, Verdana, sans-serif', 'rgba(255,255,255,0.85)');
  if (plot.crop) {
    const crop = CROPS[plot.crop];
    const stage = Math.min(1, plot.age / crop.growDays);
    const mature = isMature(state, plot);
    text(ctx, crop.name, x + w - 14, y + 26, 'bold 13px Trebuchet MS, Verdana, sans-serif', '#fff', 'right');
    drawPlant(ctx, x + w / 2, y + h - 52, 44, plot.crop, stage, frame);
    // Growth bar under the plant.
    const barW = w - 36;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(ctx, x + 18, y + h - 44, barW, 8, 4); ctx.fill();
    ctx.fillStyle = mature ? '#ffd93b' : '#8fd694';
    rr(ctx, x + 18, y + h - 44, Math.max(8, barW * stage), 8, 4); ctx.fill();
    // Moisture bar.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(ctx, x + 18, y + h - 30, barW, 8, 4); ctx.fill();
    ctx.fillStyle = plot.water >= 30 ? PALETTE.water : '#e07a3f';
    rr(ctx, x + 18, y + h - 30, Math.max(8, barW * (plot.water / 100)), 8, 4); ctx.fill();
    text(ctx, mature ? 'READY!' : `Day ${Math.floor(plot.age)} of ${crop.growDays}`, x + w / 2, y + h - 8, 'bold 12px Trebuchet MS, Verdana, sans-serif', mature ? '#ffe066' : '#fff', 'center');
    if (mature) {
      ctx.save();
      ctx.shadowColor = '#ffd93b'; ctx.shadowBlur = 18;
      ctx.strokeStyle = '#ffd93b'; ctx.lineWidth = 3;
      rr(ctx, x + 3, y + 3, w - 6, h - 6, 12); ctx.stroke();
      ctx.restore();
    } else if (plot.water < 30) {
      text(ctx, 'THIRSTY 💧', x + w / 2, y + 44, 'bold 12px Trebuchet MS, Verdana, sans-serif', '#ffb08a', 'center');
    }
  } else if (plot.tilled) {
    text(ctx, 'Empty bed', x + w / 2, y + h / 2 - 6, 'bold 14px Trebuchet MS, Verdana, sans-serif', '#f5e6c8', 'center');
    text(ctx, 'plant a seed!', x + w / 2, y + h / 2 + 14, '13px Trebuchet MS, Verdana, sans-serif', '#e8d5ae', 'center');
  } else {
    text(ctx, 'Wild grass', x + w / 2, y + h / 2 - 6, 'bold 14px Trebuchet MS, Verdana, sans-serif', '#eaf6d8', 'center');
    text(ctx, 'till with the trowel', x + w / 2, y + h / 2 + 14, '13px Trebuchet MS, Verdana, sans-serif', '#d8e8c0', 'center');
  }
  if (state.selected === index) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    rr(ctx, x + 1, y + 1, w - 2, h - 2, 12); ctx.stroke();
  }
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#2e5d3a';
  ctx.fillRect(0, 0, CANVAS_W, TOP_H);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, TOP_H - 4, CANVAS_W, 4);
  const season = seasonOf(state.day);
  text(ctx, 'SUNPATCH GARDEN', 16, 42, 'bold 26px Georgia, serif', '#fff8e7');
  // Coins.
  text(ctx, `🪙 ${state.coins}`, 300, 42, 'bold 22px Trebuchet MS, Verdana, sans-serif', '#ffd93b');
  // Day + season.
  text(ctx, `Day ${state.day} of ${GOAL_DAY} · ${season.name}`, 470, 42, 'bold 20px Trebuchet MS, Verdana, sans-serif', '#ffffff');
  // Season calendar: 10 cells, one per day of the season.
  const calX = 760;
  const calY = 16;
  text(ctx, 'SEASON', calX, calY + 9, 'bold 10px Trebuchet MS, Verdana, sans-serif', '#cfe8c0');
  const cell = 19;
  const gap = 3;
  for (let d = 1; d <= DAYS_PER_SEASON; d++) {
    const cx = calX + (d - 1) * (cell + gap);
    const done = d < dayInSeason(state.day);
    const today = d === dayInSeason(state.day);
    ctx.fillStyle = today ? '#ffd93b' : done ? season.color : 'rgba(255,255,255,0.25)';
    rr(ctx, cx, calY + 14, cell, cell, 4); ctx.fill();
    if (today) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      rr(ctx, cx, calY + 14, cell, cell, 4); ctx.stroke();
    }
    text(ctx, String(d), cx + cell / 2, calY + 29, 'bold 11px Trebuchet MS, Verdana, sans-serif', today ? '#2f2a1e' : '#ffffff', 'center');
  }
  // Weather.
  const weatherIcon = state.weather === 'rain' ? '🌧️' : state.weather === 'cloudy' ? '⛅' : '☀️';
  text(ctx, `${weatherIcon} ${state.weather}`, 1010, 42, 'bold 18px Trebuchet MS, Verdana, sans-serif', '#ffffff');
  // Mute button, far right, clear of the calendar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  rr(ctx, 1200, 12, 64, 40, 8); ctx.fill();
  text(ctx, state.muted ? '🔇' : '♪', 1232, 40, 'bold 20px Trebuchet MS, Verdana, sans-serif', '#ffffff', 'center');
}

function drawLeftPanel(ctx, state) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, TOP_H, LEFT_W, CANVAS_H - TOP_H - BOTTOM_H);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(LEFT_W - 3, TOP_H, 3, CANVAS_H - TOP_H - BOTTOM_H);
  let y = TOP_H + 24;
  text(ctx, 'TOOLS  (keys 1–5)', 14, y, 'bold 13px Trebuchet MS, Verdana, sans-serif', PALETTE.inkSoft);
  y += 12;
  const toolIcons = { trowel: '⛏️', seed: '🌱', can: '🚿', basket: '🧺', hand: '🔍' };
  for (const tool of TOOLS) {
    const by = y;
    const active = state.tool === tool.id;
    ctx.fillStyle = active ? '#2e7d32' : '#efe6cf';
    rr(ctx, 12, by, LEFT_W - 24, 42, 8); ctx.fill();
    if (active) { ctx.strokeStyle = '#ffd93b'; ctx.lineWidth = 3; rr(ctx, 12, by, LEFT_W - 24, 42, 8); ctx.stroke(); }
    text(ctx, `${toolIcons[tool.id]} ${tool.name}`, 22, by + 27, 'bold 15px Trebuchet MS, Verdana, sans-serif', active ? '#ffffff' : PALETTE.ink);
    y += 50;
  }
  y += 6;
  text(ctx, 'SEEDS — pick one, then plant', 14, y, 'bold 13px Trebuchet MS, Verdana, sans-serif', PALETTE.inkSoft);
  y += 10;
  for (const id of CROP_IDS) {
    const crop = CROPS[id];
    const by = y;
    const active = state.seedChoice === id;
    ctx.fillStyle = active ? '#fff3c4' : '#fbf4e2';
    rr(ctx, 12, by, LEFT_W - 24, 40, 8); ctx.fill();
    if (active) { ctx.strokeStyle = '#f2b705'; ctx.lineWidth = 2; rr(ctx, 12, by, LEFT_W - 24, 40, 8); ctx.stroke(); }
    const bonus = seasonBonusOf(state, id);
    const bonusTxt = bonus > 1 ? ` ★×${bonus}` : '';
    text(ctx, `${crop.emoji} ${crop.name} — ${crop.cost}c${bonusTxt}`, 20, by + 17, 'bold 13px Trebuchet MS, Verdana, sans-serif', PALETTE.ink);
    text(ctx, `${crop.growDays} days · sells ${priceOf(state, id)}c`, 20, by + 34, '12px Trebuchet MS, Verdana, sans-serif', PALETTE.inkSoft);
    y += 46;
  }
  y += 4;
  text(ctx, 'BASKET — harvest to sell', 14, y, 'bold 13px Trebuchet MS, Verdana, sans-serif', PALETTE.inkSoft);
  y += 18;
  const total = harvestCount(state);
  if (total === 0) {
    text(ctx, 'Empty. Ripe crops land here.', 14, y, '12px Trebuchet MS, Verdana, sans-serif', PALETTE.inkSoft);
  } else {
    for (const id of CROP_IDS) {
      if (state.inventory[id] === 0) continue;
      text(ctx, `${CROPS[id].emoji} ${CROPS[id].name} × ${state.inventory[id]}`, 14, y, '13px Trebuchet MS, Verdana, sans-serif', PALETTE.ink);
      y += 18;
    }
  }
}

function drawRightPanel(ctx, state) {
  const x0 = CANVAS_W - RIGHT_W;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x0, TOP_H, RIGHT_W, CANVAS_H - TOP_H - BOTTOM_H);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(x0, TOP_H, 3, CANVAS_H - TOP_H - BOTTOM_H);
  let y = TOP_H + 24;
  text(ctx, 'MARKET', x0 + 14, y, 'bold 13px Trebuchet MS, Verdana, sans-serif', PALETTE.inkSoft);
  y += 12;
  for (const id of CROP_IDS) {
    const crop = CROPS[id];
    const bonus = seasonBonusOf(state, id);
    const by = y;
    ctx.fillStyle = '#fbf4e2';
    rr(ctx, x0 + 12, by, RIGHT_W - 24, 30, 6); ctx.fill();
    text(ctx, `${crop.emoji} ${crop.name}`, x0 + 20, by + 20, '13px Trebuchet MS, Verdana, sans-serif', PALETTE.ink);
    text(ctx, `${priceOf(state, id)}c${bonus > 1 ? ' ★' : ''}`, x0 + RIGHT_W - 20, by + 20, 'bold 13px Trebuchet MS, Verdana, sans-serif', bonus > 1 ? '#b7791f' : PALETTE.ink, 'right');
    y += 36;
  }
  // Sell all button.
  const sellY = y + 6;
  const hasHarvest = harvestCount(state) > 0;
  ctx.fillStyle = hasHarvest ? '#f2b705' : '#d8cdb2';
  rr(ctx, x0 + 12, sellY, RIGHT_W - 24, 44, 8); ctx.fill();
  text(ctx, hasHarvest ? `SELL ALL (${harvestCount(state)})` : 'SELL ALL', x0 + RIGHT_W / 2, sellY + 28, 'bold 15px Trebuchet MS, Verdana, sans-serif', '#2f2a1e', 'center');
  y = sellY + 44 + 18;
  // Weather box.
  text(ctx, 'WEATHER', x0 + 14, y, 'bold 13px Trebuchet MS, Verdana, sans-serif', PALETTE.inkSoft);
  y += 20;
  const weatherTxt = state.weather === 'rain'
    ? 'Rain today — every bed is watered free!'
    : state.weather === 'cloudy'
      ? 'Cloudy today. Crops drink a little less.'
      : 'Sunny today. Water thirsty beds!';
  for (const line of wrapLines(ctx, weatherTxt, RIGHT_W - 28, '12px Trebuchet MS, Verdana, sans-serif')) {
    text(ctx, line, x0 + 14, y, '12px Trebuchet MS, Verdana, sans-serif', PALETTE.ink);
    y += 16;
  }
  y += 10;
  // Goal box.
  text(ctx, 'GOAL', x0 + 14, y, 'bold 13px Trebuchet MS, Verdana, sans-serif', PALETTE.inkSoft);
  y += 20;
  for (const line of wrapLines(ctx, `Earn ${GOAL_COINS} coins by Day ${GOAL_DAY}.`, RIGHT_W - 28, '12px Trebuchet MS, Verdana, sans-serif')) {
    text(ctx, line, x0 + 14, y, '12px Trebuchet MS, Verdana, sans-serif', PALETTE.ink);
    y += 16;
  }
  const prog = Math.min(1, state.coins / GOAL_COINS);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  rr(ctx, x0 + 14, y + 4, RIGHT_W - 28, 10, 5); ctx.fill();
  ctx.fillStyle = goalReached(state) ? '#2e7d32' : '#f2b705';
  rr(ctx, x0 + 14, y + 4, Math.max(10, (RIGHT_W - 28) * prog), 10, 5); ctx.fill();
  text(ctx, `${state.coins} / ${GOAL_COINS} coins`, x0 + 14, y + 32, 'bold 12px Trebuchet MS, Verdana, sans-serif', goalReached(state) ? '#2e7d32' : PALETTE.ink);
  y += 52;
  // Message log.
  text(ctx, 'GARDEN NEWS', x0 + 14, y, 'bold 13px Trebuchet MS, Verdana, sans-serif', PALETTE.inkSoft);
  y += 18;
  for (const line of wrapLines(ctx, state.message, RIGHT_W - 28, '12px Trebuchet MS, Verdana, sans-serif')) {
    text(ctx, line, x0 + 14, y, '12px Trebuchet MS, Verdana, sans-serif', PALETTE.ink);
    y += 16;
  }
  // End Day button, bottom of the panel.
  const endY = CANVAS_H - BOTTOM_H - 56;
  ctx.fillStyle = '#2e7d32';
  rr(ctx, x0 + 12, endY, RIGHT_W - 24, 44, 8); ctx.fill();
  text(ctx, 'END DAY  →', x0 + RIGHT_W / 2, endY + 28, 'bold 16px Trebuchet MS, Verdana, sans-serif', '#ffffff', 'center');
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = '#2e5d3a';
  ctx.fillRect(0, CANVAS_H - BOTTOM_H, CANVAS_W, BOTTOM_H);
  const crop = CROPS[state.seedChoice];
  text(ctx, `1–5 tools · Click a bed to use the ${state.tool} · ${crop.emoji} Planting: ${crop.name} (${crop.blurb}) · Enter: end day · M: mute`, 16, CANVAS_H - 12, '13px Trebuchet MS, Verdana, sans-serif', '#d8ecd2');
}

function drawTitle(ctx, state, frame) {
  // A calm garden behind the title, drawn from the live state.
  drawGardenScene(ctx, state, frame);
  ctx.fillStyle = 'rgba(20,40,20,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, 'SUNPATCH', CANVAS_W / 2, 250, 'bold 84px Georgia, serif', '#fff8e7', 'center');
  text(ctx, 'GARDEN', CANVAS_W / 2, 330, 'bold 84px Georgia, serif', '#ffd93b', 'center');
  text(ctx, 'Till the soil. Plant the seeds. Water every bed. Sell the harvest.', CANVAS_W / 2, 380, '20px Trebuchet MS, Verdana, sans-serif', '#ffffff', 'center');
  text(ctx, 'Earn 500 coins before Day 40 — and mind the seasons.', CANVAS_W / 2, 408, '20px Trebuchet MS, Verdana, sans-serif', '#ffffff', 'center');
  const pulse = 0.65 + 0.35 * Math.sin(frame * 0.06);
  ctx.fillStyle = `rgba(242,183,5,${pulse})`;
  rr(ctx, CANVAS_W / 2 - 190, 450, 380, 56, 12); ctx.fill();
  text(ctx, 'CLICK OR PRESS ENTER', CANVAS_W / 2, 486, 'bold 20px Trebuchet MS, Verdana, sans-serif', '#2f2a1e', 'center');
  text(ctx, 'Mouse + keyboard · 1–5 switch tools · Enter ends the day', CANVAS_W / 2, 540, '15px Trebuchet MS, Verdana, sans-serif', '#e8f2dd', 'center');
}

function drawGameOver(ctx, state) {
  drawGardenScene(ctx, state, 0);
  ctx.fillStyle = 'rgba(20,40,20,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, 'SEASON OVER', CANVAS_W / 2, 240, 'bold 64px Georgia, serif', '#fff8e7', 'center');
  const won = goalReached(state);
  text(ctx, won ? 'You reached the 500-coin goal. The garden thrives!' : `You earned ${state.coins} coins — the 500-coin goal stays for next season.`, CANVAS_W / 2, 300, '22px Trebuchet MS, Verdana, sans-serif', '#ffd93b', 'center');
  text(ctx, `FINAL SCORE  ${state.coins} coins`, CANVAS_W / 2, 360, 'bold 28px Trebuchet MS, Verdana, sans-serif', '#ffffff', 'center');
  const s = state.stats;
  text(ctx, `Planted ${s.planted} · Watered ${s.watered} · Harvested ${s.harvested} · Sold ${s.sold} · Earned ${s.earned} coins`, CANVAS_W / 2, 410, '18px Trebuchet MS, Verdana, sans-serif', '#e8f2dd', 'center');
  text(ctx, 'Press R to play again', CANVAS_W / 2, 480, '18px Trebuchet MS, Verdana, sans-serif', '#ffffff', 'center');
}

function drawGardenScene(ctx, state, frame) {
  // Sky + grass.
  const season = seasonOf(state.day);
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, season.sky);
  grad.addColorStop(1, '#8fce7d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, TOP_H, CANVAS_W, CANVAS_H - TOP_H - BOTTOM_H);
  // Garden beds.
  const cellW = GARDEN_W / COLS;
  const cellH = GARDEN_H / ROWS;
  for (let i = 0; i < state.plots.length; i++) {
    const r = Math.floor(i / COLS);
    const c = i % COLS;
    drawPlot(ctx, state, i, GARDEN_X + c * cellW + 6, GARDEN_Y + r * cellH + 6, cellW - 12, cellH - 12, frame);
  }
  // Popups.
  for (const p of state.popups) {
    const alpha = Math.max(0, p.life);
    ctx.globalAlpha = alpha;
    text(ctx, p.text, p.x, p.y - (1 - p.life) * 40, 'bold 16px Trebuchet MS, Verdana, sans-serif', p.color, 'center');
    ctx.globalAlpha = 1;
  }
}

function drawCursor(ctx, state) {
  if (state.screen !== 'play' || state.mouse == null) return;
  const icons = { trowel: '⛏️', seed: '🌱', can: '🚿', basket: '🧺', hand: '🔍' };
  const { x, y } = state.mouse;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 6;
  ctx.fillStyle = '#fff8e7';
  ctx.beginPath(); ctx.arc(x + 18, y + 18, 17, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  text(ctx, icons[state.tool], x + 18, y + 25, '18px Trebuchet MS, Verdana, sans-serif', '#2f2a1e', 'center');
  // The watering can in hand: a little droplet trail when watering.
  if (state.tool === 'can') {
    ctx.fillStyle = 'rgba(63,167,214,0.8)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(x + 10 + i * 8, y + 40 + i * 6, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function render(ctx, state, frame) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (state.screen === 'title') {
    drawTitle(ctx, state, frame);
    drawTopBar(ctx, state);
    return;
  }
  if (state.screen === 'gameover') {
    drawGameOver(ctx, state);
    drawTopBar(ctx, state);
    return;
  }
  drawGardenScene(ctx, state, frame);
  drawTopBar(ctx, state);
  drawLeftPanel(ctx, state);
  drawRightPanel(ctx, state);
  drawBottomBar(ctx, state);
  drawCursor(ctx, state);
}
