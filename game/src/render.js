// Golden Sprout — everything the eye sees, drawn on one canvas with plain
// 2D shapes: sky, sun and moon, grass that changes with the season, beds and
// crops at every growth stage, the gardener with the tool in hand, and the
// HUD (top bar, seed shop, harvest basket, festival goal, toolbar).

import {
  BED_COLS, BED_HEIGHT, BED_ROWS, BED_WIDTH, BEDS_ORIGIN_X, BEDS_ORIGIN_Y,
  CANVAS_HEIGHT, CANVAS_WIDTH, CAN_CAPACITY, CROPS, CROP_IDS, FENCE_Y,
  GOAL_COINS, POND, SCARECROW, SEASONS, SIDE_PANEL_X, SKY_BOTTOM,
  TOOLBAR_HEIGHT, TOOLS, TOOL_LABELS, TOP_BAR_HEIGHT, bedIndex, bedRect,
} from './config.js';
import {
  dayInSeason, daysLeft, isNight, seasonIndex, seasonName, stageOf,
  timeLabel, totalHarvested,
} from './world.js';

// ---- small helpers ----

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function text(ctx, str, x, y, font, color, align = 'left', baseline = 'alphabetic') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

// Sky keyframes across one day: [time, top colour, bottom colour].
const SKY_KEYS = [
  [0.0, '#8fb8e8', '#cfe8ff'],
  [0.3, '#7ec8f5', '#d8f0ff'],
  [0.6, '#f7c98a', '#ffe9c4'],
  [0.75, '#ff9e7a', '#ffd0a8'],
  [0.85, '#5a5a9e', '#2c2c5e'],
  [1.0, '#141a38', '#0c1026'],
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mixHex(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))},${Math.round(lerp(ca[1], cb[1], t))},${Math.round(lerp(ca[2], cb[2], t))})`;
}

function skyColors(t) {
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    const [t0, top0, bot0] = SKY_KEYS[i];
    const [t1, top1, bot1] = SKY_KEYS[i + 1];
    if (t >= t0 && t <= t1) {
      const k = (t - t0) / (t1 - t0);
      return [mixHex(top0, top1, k), mixHex(bot0, bot1, k)];
    }
  }
  return [SKY_KEYS[SKY_KEYS.length - 1][1], SKY_KEYS[SKY_KEYS.length - 1][2]];
}

// 0 in full daylight, rising to 1 in deep night.
export function nightFactor(t) {
  if (t < 0.75) return 0;
  if (t < 0.85) return (t - 0.75) / 0.1 * 0.35;
  return 0.35 + ((t - 0.85) / 0.15) * 0.15;
}

// ---- scene ----

function drawSky(ctx, state) {
  const t = state.timeOfDay;
  const [top, bot] = skyColors(t);
  const grad = ctx.createLinearGradient(0, TOP_BAR_HEIGHT, 0, SKY_BOTTOM);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, TOP_BAR_HEIGHT, SIDE_PANEL_X, SKY_BOTTOM - TOP_BAR_HEIGHT);

  // Stars fade in at dusk and night.
  const starAlpha = clamp((t - 0.78) / 0.1, 0, 1);
  if (starAlpha > 0) {
    for (const s of state.stars) {
      const tw = 0.5 + 0.5 * Math.sin(state.animTime * 1.5 + s.tw);
      ctx.fillStyle = `rgba(255,255,255,${(starAlpha * (0.4 + 0.6 * tw)).toFixed(2)})`;
      circle(ctx, s.x, s.y, s.r);
    }
  }

  // Sun arcs across the sky during the day; the moon takes over at night.
  if (t < 0.85) {
    const k = clamp(t / 0.8, 0, 1);
    const sx = lerp(70, 900, k);
    const sy = SKY_BOTTOM - 8 - Math.sin(k * Math.PI) * 78;
    ctx.fillStyle = '#ffd93d';
    circle(ctx, sx, sy, 22);
    ctx.fillStyle = 'rgba(255,217,61,0.25)';
    circle(ctx, sx, sy, 32);
  }
  if (t > 0.8) {
    const k = clamp((t - 0.8) / 0.2, 0, 1);
    const mx = lerp(120, 880, k);
    const my = SKY_BOTTOM - 14 - Math.sin(k * Math.PI) * 62;
    ctx.fillStyle = '#f4f1de';
    circle(ctx, mx, my, 18);
    ctx.fillStyle = 'rgba(200,200,220,0.5)';
    circle(ctx, mx - 6, my - 4, 4);
    circle(ctx, mx + 5, my + 6, 3);
  }

  // Drifting clouds (hidden once night falls).
  const cloudAlpha = 1 - clamp((t - 0.75) / 0.1, 0, 1);
  if (cloudAlpha > 0) {
    ctx.fillStyle = `rgba(255,255,255,${(0.9 * cloudAlpha).toFixed(2)})`;
    for (const c of state.clouds) {
      circle(ctx, c.x, c.y, 14 * c.s);
      circle(ctx, c.x + 16 * c.s, c.y + 3, 11 * c.s);
      circle(ctx, c.x - 16 * c.s, c.y + 4, 10 * c.s);
    }
  }

  // Distant hills along the fence line.
  const season = SEASONS[seasonIndex(state.dayIndex)];
  ctx.fillStyle = season.hill;
  ctx.beginPath();
  ctx.moveTo(0, SKY_BOTTOM);
  ctx.quadraticCurveTo(240, SKY_BOTTOM - 26, 480, SKY_BOTTOM);
  ctx.quadraticCurveTo(720, SKY_BOTTOM - 20, SIDE_PANEL_X, SKY_BOTTOM);
  ctx.closePath();
  ctx.fill();
}

function drawGrass(ctx, state) {
  const season = SEASONS[seasonIndex(state.dayIndex)];
  ctx.fillStyle = season.grass;
  ctx.fillRect(0, SKY_BOTTOM, SIDE_PANEL_X, CANVAS_HEIGHT - TOOLBAR_HEIGHT - SKY_BOTTOM);
  // Mown stripes for a tended-garden feel.
  ctx.fillStyle = season.grassDark;
  for (let i = 0; i < 6; i++) {
    if (i % 2 === 0) ctx.fillRect(0, SKY_BOTTOM + i * 78, SIDE_PANEL_X, 40);
  }
  // Snow dusting in Winter.
  if (seasonIndex(state.dayIndex) === 3) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 26; i++) {
      const x = ((i * 173) % 960) + 10;
      const y = SKY_BOTTOM + ((i * 97) % 440) + 6;
      ctx.fillRect(x, y, 26, 5);
    }
  }
}

function drawFence(ctx) {
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(16, FENCE_Y - 4, SIDE_PANEL_X - 32, 6);
  ctx.fillStyle = '#a07d4e';
  for (let x = 24; x < SIDE_PANEL_X - 16; x += 48) {
    ctx.fillRect(x, FENCE_Y - 16, 10, 26);
    ctx.beginPath();
    ctx.moveTo(x, FENCE_Y - 16);
    ctx.lineTo(x + 5, FENCE_Y - 24);
    ctx.lineTo(x + 10, FENCE_Y - 16);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPond(ctx, state) {
  const { x, y, w, h } = POND;
  ctx.fillStyle = '#7ec8e3';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4aa8d8';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h / 2 + 8, w / 2 - 14, h / 2 - 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ripples.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const ry = y + 34 + i * 38 + Math.sin(state.animTime * 1.2 + i * 2) * 3;
    ctx.beginPath();
    ctx.ellipse(x + w / 2, ry, 52 - i * 10, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  text(ctx, 'Pond — click to refill the can', x + w / 2, y + h + 16, 'italic 12px system-ui, sans-serif', '#2c4a5e', 'center');
  // A lily pad or two.
  ctx.fillStyle = '#3f9e4d';
  circle(ctx, x + 52, y + 118, 12);
  circle(ctx, x + 158, y + 44, 10);
}

function drawFlowers(ctx, state) {
  for (const f of state.flowers) {
    ctx.fillStyle = f.color;
    circle(ctx, f.x, f.y, 3.4 * f.s);
    ctx.fillStyle = '#ffd93d';
    circle(ctx, f.x, f.y, 1.4 * f.s);
  }
}

function drawScarecrow(ctx, state) {
  const { x, y } = SCARECROW;
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y - 58);
  ctx.lineTo(x, y);
  ctx.moveTo(x - 30, y - 42);
  ctx.lineTo(x + 30, y - 42);
  ctx.stroke();
  // Straw body.
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 42);
  ctx.lineTo(x + 12, y - 42);
  ctx.lineTo(x + 8, y - 6);
  ctx.lineTo(x - 8, y - 6);
  ctx.closePath();
  ctx.fill();
  // Shirt and head.
  ctx.fillStyle = '#c65d3b';
  ctx.fillRect(x - 16, y - 44, 32, 14);
  ctx.fillStyle = '#f2c89b';
  circle(ctx, x, y - 52, 10);
  // Straw hat.
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.ellipse(x, y - 58, 20, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - 58, 10, Math.PI, 0);
  ctx.fill();
}

// ---- crops ----

function drawCrop(ctx, cropId, stage, cx, cy, s, time) {
  const crop = CROPS[cropId];
  if (stage === 'seed') {
    ctx.fillStyle = crop.dark;
    circle(ctx, cx - 10, cy + 6, 2.5);
    circle(ctx, cx + 2, cy + 9, 2.5);
    circle(ctx, cx + 12, cy + 5, 2.5);
    return;
  }
  if (stage === 'sprout') {
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.ellipse(cx - 7, cy - 4, 7, 3.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + 7, cy - 4, 7, 3.5, 0.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Leaves shared by growing and mature plants.
  const leaf = (lx, ly, rx, ry) => {
    ctx.beginPath();
    ctx.ellipse(lx, ly, rx, ry, -0.4, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.fillStyle = crop.leaf;
  if (stage === 'growing') {
    leaf(cx - 9, cy - 6, 9, 4.5);
    leaf(cx + 9, cy - 6, 9, 4.5);
    leaf(cx, cy - 10, 7, 4);
    ctx.fillStyle = crop.color;
    circle(ctx, cx, cy + 4, 5);
    return;
  }
  // Mature: the crop itself, big and unmistakable.
  if (cropId === 'radish') {
    leaf(cx - 10, cy - 12, 9, 4);
    leaf(cx + 10, cy - 12, 9, 4);
    leaf(cx, cy - 16, 8, 4);
    ctx.fillStyle = crop.color;
    circle(ctx, cx, cy + 2, 13 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    circle(ctx, cx - 4, cy - 2, 4);
  } else if (cropId === 'carrot') {
    ctx.fillStyle = crop.leaf;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(cx + i * 5, cy - 12 - Math.abs(i), 3.5, 9, i * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 4);
    ctx.lineTo(cx + 10, cy - 4);
    ctx.lineTo(cx, cy + 16);
    ctx.closePath();
    ctx.fill();
  } else {
    // Pumpkin: fat orange globe with ridges and a vine.
    leaf(cx - 16, cy - 8, 10, 5);
    leaf(cx + 16, cy - 8, 10, 5);
    ctx.fillStyle = crop.color;
    circle(ctx, cx, cy + 2, 17 * s);
    ctx.strokeStyle = crop.dark;
    ctx.lineWidth = 2;
    for (const off of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.ellipse(cx + off * 0.4, cy + 2, 6, 15 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(cx - 2, cy - 18, 4, 8);
  }
}

function drawSparkle(ctx, x, y, time, delay) {
  const k = 0.6 + 0.4 * Math.sin(time * 3 + delay);
  const r = 7 * k;
  ctx.fillStyle = `rgba(255,223,80,${(0.55 + 0.45 * k).toFixed(2)})`;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

function drawDroplet(ctx, x, y, s = 1) {
  ctx.fillStyle = '#3aa7e0';
  ctx.beginPath();
  ctx.moveTo(x, y - 9 * s);
  ctx.quadraticCurveTo(x + 7 * s, y + 2 * s, x, y + 7 * s);
  ctx.quadraticCurveTo(x - 7 * s, y + 2 * s, x, y - 9 * s);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  circle(ctx, x - 2 * s, y, 1.6 * s);
}

function drawBeds(ctx, state) {
  for (let r = 0; r < BED_ROWS; r++) {
    for (let c = 0; c < BED_COLS; c++) {
      const i = bedIndex(c, r);
      const bed = state.beds[i];
      const rect = bedRect(c, r);
      // Soil: dark when wet, pale when dry.
      const wet = bed.moisture;
      ctx.fillStyle = wet > 0.4 ? '#4a3220' : '#6b4a2f';
      rr(ctx, rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let row = 1; row <= 2; row++) {
        ctx.fillRect(rect.x + 8, rect.y + (row * rect.h) / 3 - 1, rect.w - 16, 2);
      }
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      if (bed.crop) {
        const stage = stageOf(bed);
        if (stage === 'withered') {
          ctx.strokeStyle = '#8a7a5a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cx - 8, cy + 8);
          ctx.quadraticCurveTo(cx - 12, cy - 8, cx - 4, cy - 14);
          ctx.moveTo(cx + 8, cy + 8);
          ctx.quadraticCurveTo(cx + 12, cy - 6, cx + 4, cy - 12);
          ctx.stroke();
        } else {
          drawCrop(ctx, bed.crop, stage, cx, cy, 1, state.animTime);
        }
        // Weed tufts.
        if (bed.weed) {
          ctx.fillStyle = '#2f7d32';
          for (const [wx, wy] of [[-38, -18], [38, -20], [-34, 18]]) {
            ctx.beginPath();
            ctx.moveTo(rect.x + rect.w / 2 + wx - 6, rect.y + rect.h / 2 + wy + 8);
            ctx.lineTo(rect.x + rect.w / 2 + wx, rect.y + rect.h / 2 + wy - 8);
            ctx.lineTo(rect.x + rect.w / 2 + wx + 6, rect.y + rect.h / 2 + wy + 8);
            ctx.closePath();
            ctx.fill();
          }
        }
        // Aphid pests: dark dots clustered on the leaves.
        if (bed.pest) {
          ctx.fillStyle = '#3d2b4f';
          circle(ctx, cx - 8, cy - 12, 3);
          circle(ctx, cx + 2, cy - 16, 2.6);
          circle(ctx, cx + 10, cy - 10, 2.4);
          circle(ctx, cx - 2, cy - 8, 2.2);
        }
        // Ripe crops sparkle.
        if (stage === 'mature') {
          drawSparkle(ctx, rect.x + 14, rect.y + 12, state.animTime, i);
          drawSparkle(ctx, rect.x + rect.w - 14, rect.y + rect.h - 12, state.animTime, i + 2);
        }
        // A dry bed with a thirsty crop shows a water-drop marker.
        if (bed.moisture < 0.25 && !state.raining && stage !== 'withered') {
          drawDroplet(ctx, rect.x + rect.w - 12, rect.y - 8, 0.9);
        }
      }
    }
  }
}

// ---- gardener ----

function drawGardener(ctx, state) {
  const g = state.gardener;
  const bob = g.moving ? Math.sin(state.animTime * 12) * 1.5 : 0;
  const x = g.x;
  const y = g.y + bob;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, g.y + 2, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(x - 8, y - 14, 6, 14);
  ctx.fillRect(x + 2, y - 14, 6, 14);
  // Apron and shirt.
  ctx.fillStyle = '#3f6fb5';
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 34);
  ctx.lineTo(x + 11, y - 34);
  ctx.lineTo(x + 13, y - 12);
  ctx.lineTo(x - 13, y - 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f7ead0';
  ctx.fillRect(x - 11, y - 40, 22, 8);
  // Arms.
  ctx.strokeStyle = '#f2c89b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 36);
  ctx.lineTo(x - 15, y - 24);
  ctx.moveTo(x + 11, y - 36);
  ctx.lineTo(x + 15, y - 24);
  ctx.stroke();
  // Head and straw hat.
  ctx.fillStyle = '#f2c89b';
  circle(ctx, x, y - 46, 10);
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(x, y - 52, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - 53, 9, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#b23a52';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 54);
  ctx.lineTo(x + 9, y - 54);
  ctx.stroke();

  // The tool in hand, at the gardener's right side.
  const hx = x + g.facing * 16;
  const hy = y - 26;
  if (state.tool === 'can') {
    ctx.save();
    ctx.translate(hx, hy);
    if (g.watering > 0) ctx.rotate(-0.55 * g.facing);
    ctx.fillStyle = '#3a7bd5';
    rr(ctx, -9, -7, 18, 13, 3);
    ctx.fill();
    ctx.strokeStyle = '#2c5ea8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(9 * g.facing, -2);
    ctx.lineTo(18 * g.facing, -8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-6, -8, 5, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
    // Droplets while watering, falling toward the watered bed.
    if (g.watering > 0 && g.waterBed >= 0) {
      const bed = state.beds[g.waterBed];
      if (bed) {
        const rect = bedRect(g.waterBed % BED_COLS, Math.floor(g.waterBed / BED_COLS));
        const tx = rect.x + rect.w / 2;
        const ty = rect.y + rect.h / 2;
        for (let d = 0; d < 4; d++) {
          const k = ((state.animTime * 1.4 + d * 0.25) % 1);
          drawDroplet(ctx, lerp(hx + 18 * g.facing, tx, k), lerp(hy - 8, ty, k), 0.8);
        }
      }
    }
  } else if (state.tool === 'trowel') {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(0.5 * g.facing);
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(-2, -2, 4, 10);
    ctx.fillStyle = '#b8c4cc';
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.lineTo(6, -12);
    ctx.lineTo(0, -2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    // Seed packet in the crop's colour.
    const crop = CROPS[state.tool];
    ctx.fillStyle = crop.color;
    rr(ctx, hx - 7, hy - 10, 14, 18, 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hx - 7, hy - 4, 14, 4);
    ctx.fillStyle = crop.dark;
    circle(ctx, hx, hy - 7, 2.5);
  }
}

function drawRain(ctx, state) {
  if (!state.raining) return;
  ctx.strokeStyle = 'rgba(180,210,255,0.6)';
  ctx.lineWidth = 2;
  const off = (state.animTime * 420) % 26;
  for (let i = 0; i < 60; i++) {
    const x = ((i * 97) % 980) + 8;
    const y = TOP_BAR_HEIGHT + ((i * 53 + off) % 560);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 14);
    ctx.stroke();
  }
}

function drawFireflies(ctx, state) {
  if (!isNight(state.timeOfDay)) return;
  for (const f of state.fireflies) {
    const glow = 0.4 + 0.6 * Math.abs(Math.sin(state.animTime * 1.6 + f.p));
    const fx = f.x + Math.sin(state.animTime * 0.7 + f.p) * 12;
    const fy = f.y + Math.cos(state.animTime * 0.9 + f.p) * 8;
    ctx.fillStyle = `rgba(255,240,140,${(glow * 0.9).toFixed(2)})`;
    circle(ctx, fx, fy, 2.4 * f.s);
    ctx.fillStyle = `rgba(255,240,140,${(glow * 0.25).toFixed(2)})`;
    circle(ctx, fx, fy, 6 * f.s);
  }
}

// ---- HUD ----

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#33261a';
  ctx.fillRect(0, 0, CANVAS_WIDTH, TOP_BAR_HEIGHT);
  ctx.fillStyle = '#d9b380';
  ctx.fillRect(0, TOP_BAR_HEIGHT - 2, CANVAS_WIDTH, 2);

  // Title with a little sprout.
  ctx.fillStyle = '#7cc35e';
  ctx.beginPath();
  ctx.ellipse(28, 26, 8, 4, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(36, 26, 8, 4, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7cc35e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, 30);
  ctx.lineTo(32, 38);
  ctx.stroke();
  text(ctx, 'Golden Sprout', 46, 32, '700 27px system-ui, sans-serif', '#ffe9c4');
  const season = seasonName(state.dayIndex);
  text(ctx, `${season} · Day ${dayInSeason(state.dayIndex)} of 6 · Year day ${state.dayIndex + 1} / 24`, 46, 56, '14px system-ui, sans-serif', '#d9b380');

  // Time of day with a day-progress bar.
  const label = timeLabel(state.timeOfDay);
  text(ctx, label, 330, 30, '700 17px system-ui, sans-serif', '#ffe9c4');
  ctx.fillStyle = '#4a3624';
  rr(ctx, 330, 40, 140, 10, 5);
  ctx.fill();
  ctx.fillStyle = label === 'Night' ? '#8fa8e8' : '#ffd93d';
  rr(ctx, 330, 40, Math.max(10, 140 * state.timeOfDay), 10, 5);
  ctx.fill();
  text(ctx, state.raining ? 'Raining' : 'Clear skies', 330, 64, '12px system-ui, sans-serif', '#d9b380');

  // Season calendar: 4 rows x 6 days, current day gold, past days filled.
  const calX = 512;
  const calY = 9;
  const cellW = 17;
  const cellH = 12;
  const gap = 2;
  for (let s = 0; s < 4; s++) {
    text(ctx, SEASONS[s].name[0], calX - 10, calY + s * (cellH + gap) + 10, '700 11px system-ui, sans-serif', '#d9b380', 'center');
    for (let d = 0; d < 6; d++) {
      const day = s * 6 + d;
      const x = calX + d * (cellW + gap);
      const y = calY + s * (cellH + gap);
      if (day === state.dayIndex) {
        ctx.fillStyle = '#ffd93d';
        rr(ctx, x, y, cellW, cellH, 3);
        ctx.fill();
        ctx.fillStyle = '#33261a';
        ctx.font = '700 9px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(d + 1), x + cellW / 2, y + 9);
      } else if (day < state.dayIndex) {
        ctx.fillStyle = SEASONS[s].grass;
        rr(ctx, x, y, cellW, cellH, 3);
        ctx.fill();
      } else {
        ctx.strokeStyle = '#6b563e';
        ctx.lineWidth = 1;
        rr(ctx, x, y, cellW, cellH, 3);
        ctx.stroke();
      }
    }
  }

  // Coins and the festival goal.
  ctx.fillStyle = '#ffd93d';
  circle(ctx, 672, 28, 11);
  ctx.fillStyle = '#b8860b';
  text(ctx, '$', 672, 32, '700 13px system-ui, sans-serif', '#b8860b', 'center');
  text(ctx, `${state.coins} coins`, 688, 33, '700 20px system-ui, sans-serif', '#ffe9c4');
  text(ctx, `Festival goal ${GOAL_COINS}`, 688, 58, '13px system-ui, sans-serif', '#d9b380');
  ctx.fillStyle = '#4a3624';
  rr(ctx, 820, 48, 130, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd93d';
  rr(ctx, 820, 48, Math.max(12, 130 * clamp(state.coins / GOAL_COINS, 0, 1)), 12, 6);
  ctx.fill();

  text(ctx, `Best: ${state.best} coins`, 1264, 30, '14px system-ui, sans-serif', '#d9b380', 'right');
  text(ctx, 'P pause · R restart', 1264, 56, '13px system-ui, sans-serif', '#d9b380', 'right');
}

// Side panel geometry, shared by drawing and hit-testing.
export function shopRowY(i) {
  return 118 + i * 66;
}

export function drawSidePanel(ctx, state) {
  const px = SIDE_PANEL_X + 8;
  const pw = CANVAS_WIDTH - SIDE_PANEL_X - 16;
  ctx.fillStyle = '#f7ead0';
  rr(ctx, px, 80, pw, 560, 12);
  ctx.fill();
  ctx.strokeStyle = '#d9b380';
  ctx.lineWidth = 2;
  rr(ctx, px, 80, pw, 560, 12);
  ctx.stroke();

  // Seed shop.
  text(ctx, 'Seed Shop', px + 14, 108, '700 19px system-ui, sans-serif', '#7a4a1f');
  for (let i = 0; i < CROP_IDS.length; i++) {
    const id = CROP_IDS[i];
    const crop = CROPS[id];
    const y = shopRowY(i);
    const inSeason = seasonIndex(state.dayIndex) === crop.season;
    ctx.fillStyle = inSeason ? '#fff3c4' : '#fffaf0';
    rr(ctx, px + 8, y, pw - 16, 60, 8);
    ctx.fill();
    ctx.fillStyle = crop.color;
    circle(ctx, px + 30, y + 22, 13);
    ctx.fillStyle = '#ffffff';
    text(ctx, crop.name[0], px + 30, y + 27, '700 14px system-ui, sans-serif', '#ffffff', 'center');
    text(ctx, crop.name, px + 52, y + 22, '700 16px system-ui, sans-serif', '#3a2a18');
    if (inSeason) text(ctx, '★ in season', px + 52, y + 40, '700 12px system-ui, sans-serif', '#d18a12');
    else text(ctx, `Loves ${crop.loves}`, px + 52, y + 40, '12px system-ui, sans-serif', '#8a6a42');
    text(ctx, `Cost ${crop.cost} · Own ${state.seeds[id]}`, px + 52, y + 54, '12px system-ui, sans-serif', '#8a6a42');
    // Buy button.
    ctx.fillStyle = state.coins >= crop.cost ? '#4caf50' : '#b8b0a0';
    rr(ctx, px + pw - 96, y + 15, 84, 30, 6);
    ctx.fill();
    text(ctx, `Buy ${crop.cost}`, px + pw - 54, y + 35, '700 14px system-ui, sans-serif', '#ffffff', 'center');
  }

  // Harvest basket.
  text(ctx, 'Harvest Basket', px + 14, 350, '700 19px system-ui, sans-serif', '#7a4a1f');
  let by = 372;
  for (const id of CROP_IDS) {
    const crop = CROPS[id];
    ctx.fillStyle = crop.color;
    circle(ctx, px + 22, by, 7);
    text(ctx, crop.name, px + 38, by + 5, '15px system-ui, sans-serif', '#3a2a18');
    text(ctx, `× ${state.harvested[id]}`, px + pw - 16, by + 5, '700 15px system-ui, sans-serif', '#3a2a18', 'right');
    by += 26;
  }
  ctx.strokeStyle = '#d9b380';
  ctx.beginPath();
  ctx.moveTo(px + 14, by + 2);
  ctx.lineTo(px + pw - 14, by + 2);
  ctx.stroke();
  text(ctx, `Total picked: ${totalHarvested(state)}`, px + 14, by + 24, '700 15px system-ui, sans-serif', '#7a4a1f');

  // Harvest Festival goal card.
  text(ctx, 'Harvest Festival', px + 14, 492, '700 19px system-ui, sans-serif', '#7a4a1f');
  text(ctx, `${daysLeft(state.dayIndex)} days left · ends after Winter`, px + 14, 518, '13px system-ui, sans-serif', '#8a6a42');
  ctx.fillStyle = '#e8d9b8';
  rr(ctx, px + 14, 530, pw - 28, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd93d';
  rr(ctx, px + 14, 530, Math.max(16, (pw - 28) * clamp(state.coins / GOAL_COINS, 0, 1)), 16, 8);
  ctx.fill();
  text(ctx, `${state.coins} / ${GOAL_COINS} coins`, px + 14, 568, '700 15px system-ui, sans-serif', '#3a2a18');
  text(ctx, state.coins >= GOAL_COINS ? 'Goal reached — hold on till Winter!' : 'Grow and sell crops to reach the goal.', px + 14, 592, '12px system-ui, sans-serif', '#8a6a42');
}

function drawToolbar(ctx, state) {
  ctx.fillStyle = '#33261a';
  ctx.fillRect(0, CANVAS_HEIGHT - TOOLBAR_HEIGHT, CANVAS_WIDTH, TOOLBAR_HEIGHT);
  ctx.fillStyle = '#d9b380';
  ctx.fillRect(0, CANVAS_HEIGHT - TOOLBAR_HEIGHT, CANVAS_WIDTH, 2);
  for (let i = 0; i < TOOLS.length; i++) {
    const tool = TOOLS[i];
    const x = 16 + i * 116;
    const y = CANVAS_HEIGHT - TOOLBAR_HEIGHT + 8;
    const selected = state.tool === tool;
    ctx.fillStyle = selected ? '#6b4a2f' : '#4a3624';
    rr(ctx, x, y, 108, 56, 8);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#ffd93d';
      ctx.lineWidth = 3;
      rr(ctx, x, y, 108, 56, 8);
      ctx.stroke();
    }
    // Tool icon.
    if (tool === 'can') {
      ctx.fillStyle = '#3a7bd5';
      rr(ctx, x + 12, y + 16, 20, 14, 3);
      ctx.fill();
      ctx.strokeStyle = '#2c5ea8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 32, y + 20);
      ctx.lineTo(x + 40, y + 14);
      ctx.stroke();
      // Water level bar with the count at the slot's right edge, clear of
      // the key hint centred below the label.
      ctx.fillStyle = '#2c2118';
      ctx.fillRect(x + 48, y + 20, 46, 8);
      ctx.fillStyle = '#3aa7e0';
      ctx.fillRect(x + 48, y + 20, 46 * (state.water / CAN_CAPACITY), 8);
      text(ctx, `${state.water}/${CAN_CAPACITY}`, x + 100, y + 42, '11px system-ui, sans-serif', '#d9b380', 'right');
    } else if (tool === 'trowel') {
      ctx.fillStyle = '#8a6a42';
      ctx.fillRect(x + 20, y + 22, 4, 12);
      ctx.fillStyle = '#b8c4cc';
      ctx.beginPath();
      ctx.moveTo(x + 14, y + 12);
      ctx.lineTo(x + 28, y + 12);
      ctx.lineTo(x + 22, y + 24);
      ctx.closePath();
      ctx.fill();
    } else {
      const crop = CROPS[tool];
      ctx.fillStyle = crop.color;
      rr(ctx, x + 12, y + 12, 18, 24, 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 12, y + 20, 18, 5);
      text(ctx, `× ${state.seeds[tool]}`, x + 36, y + 30, '700 13px system-ui, sans-serif', '#ffe9c4');
    }
    text(ctx, TOOL_LABELS[tool], x + 54, y + 18, '12px system-ui, sans-serif', '#ffe9c4', 'center');
    text(ctx, `key ${i + 1}`, x + 54, y + 46, '11px system-ui, sans-serif', '#d9b380', 'center');
  }
  text(ctx, 'WASD / arrows walk · Click a bed to use the tool · Click the pond to refill', 1264, CANVAS_HEIGHT - 44, '13px system-ui, sans-serif', '#d9b380', 'right');
  text(ctx, 'Ripe crops sparkle — click them to harvest · Weeds slow growth, aphids wither crops — clear both with the trowel', 1264, CANVAS_HEIGHT - 22, '13px system-ui, sans-serif', '#d9b380', 'right');
}

function drawToast(ctx, state) {
  if (!state.toast) return;
  const str = state.toast.text;
  ctx.font = '700 15px system-ui, sans-serif';
  const w = ctx.measureText(str).width + 32;
  const x = (SIDE_PANEL_X - w) / 2;
  const y = CANVAS_HEIGHT - TOOLBAR_HEIGHT - 44;
  ctx.fillStyle = 'rgba(43,32,20,0.92)';
  rr(ctx, x, y, w, 32, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd93d';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, 32, 16);
  ctx.stroke();
  text(ctx, str, x + w / 2, y + 21, '700 15px system-ui, sans-serif', '#ffe9c4', 'center');
}

// ---- overlays ----

function overlayPanel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(20,26,40,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = '#f7ead0';
  rr(ctx, 340, 150, 600, 400, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  rr(ctx, 340, 150, 600, 400, 16);
  ctx.stroke();
  text(ctx, title, 640, 220, '700 40px system-ui, sans-serif', '#3a2a18', 'center');
  let y = 268;
  for (const line of lines) {
    text(ctx, line.text, 640, y, line.bold ? '700 17px system-ui, sans-serif' : '16px system-ui, sans-serif', line.color || '#5a4632', 'center');
    y += 30;
  }
  return y;
}

function drawTitle(ctx, state) {
  const y = overlayPanel(ctx, 'Golden Sprout', [
    { text: 'A cozy garden game. Plant, water and harvest', bold: true },
    { text: 'through Spring, Summer, Autumn and Winter.' },
    { text: 'Grow 300 coins by the end of Winter to win' },
    { text: 'the Harvest Festival!' },
    { text: 'Radishes love Spring · Carrots love Summer · Pumpkins love Autumn', color: '#7a4a1f' },
    { text: 'In-season crops sell for +50%. Keep the soil wet — crops only' },
    { text: 'grow in daylight on wet soil. Pull weeds, shoo aphids.' },
  ], '#7cc35e');
  text(ctx, 'WASD / arrows walk · Click a bed to use the tool · 1–5 pick a tool', 640, y + 12, '15px system-ui, sans-serif', '#5a4632', 'center');
  text(ctx, 'Click the pond to refill the can · P pause · R restart', 640, y + 38, '15px system-ui, sans-serif', '#5a4632', 'center');
  if (state.best > 0) text(ctx, `Best so far: ${state.best} coins`, 640, y + 70, '700 16px system-ui, sans-serif', '#7a4a1f', 'center');
  text(ctx, 'Press SPACE or click to start', 640, y + 104, '700 19px system-ui, sans-serif', '#2f7d32', 'center');
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(20,26,40,0.6)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  text(ctx, 'Paused', 640, 330, '700 44px system-ui, sans-serif', '#ffe9c4', 'center');
  text(ctx, 'Press P to keep gardening', 640, 380, '18px system-ui, sans-serif', '#d9b380', 'center');
}

function drawEnd(ctx, state) {
  const win = state.phase === 'win';
  const y = overlayPanel(ctx, win ? 'Harvest Festival!' : 'Winter has come…', win ? [
    { text: `You grew ${state.coins} coins — the festival is saved!`, bold: true },
    { text: `Harvested ${totalHarvested(state)} crops across the year.` },
    { text: `Best: ${state.best} coins.` },
  ] : [
    { text: `You grew ${state.coins} of ${GOAL_COINS} coins.`, bold: true },
    { text: `Harvested ${totalHarvested(state)} crops across the year.` },
    { text: 'The festival needed 300. The garden will try again in Spring!' },
    { text: `Best: ${state.best} coins.` },
  ], win ? '#ffd93d' : '#8fa8e8');
  text(ctx, 'Press R to plant a new year', 640, y + 16, '700 19px system-ui, sans-serif', '#2f7d32', 'center');
}

// ---- main draw ----

export function drawScene(ctx, state) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawSky(ctx, state);
  drawGrass(ctx, state);
  drawFence(ctx);
  drawFlowers(ctx, state);
  drawPond(ctx, state);
  drawScarecrow(ctx, state);
  drawBeds(ctx, state);
  // Dusk and night dim the garden (but not the gardener or the HUD).
  const nf = nightFactor(state.timeOfDay);
  if (nf > 0) {
    ctx.fillStyle = `rgba(16,22,56,${nf.toFixed(2)})`;
    ctx.fillRect(0, SKY_BOTTOM, SIDE_PANEL_X, CANVAS_HEIGHT - TOOLBAR_HEIGHT - SKY_BOTTOM);
  }
  drawGardener(ctx, state);
  drawFireflies(ctx, state);
  drawRain(ctx, state);
  drawTopBar(ctx, state);
  drawSidePanel(ctx, state);
  drawToolbar(ctx, state);
  drawToast(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'paused') drawPaused(ctx);
  else if (state.phase === 'win' || state.phase === 'lose') drawEnd(ctx, state);
}

// Clickable regions, matching the drawing above.
export function hitRegions(state) {
  const regions = { beds: [], pond: null, buy: [], shopRows: [], toolbar: [] };
  for (let r = 0; r < BED_ROWS; r++) {
    for (let c = 0; c < BED_COLS; c++) {
      regions.beds.push({ index: bedIndex(c, r), rect: bedRect(c, r) });
    }
  }
  regions.pond = { x: POND.x, y: POND.y, w: POND.w, h: POND.h };
  const px = SIDE_PANEL_X + 8;
  const pw = CANVAS_WIDTH - SIDE_PANEL_X - 16;
  for (let i = 0; i < CROP_IDS.length; i++) {
    const y = shopRowY(i);
    regions.buy.push({ crop: CROP_IDS[i], rect: { x: px + pw - 96, y: y + 15, w: 84, h: 30 } });
    regions.shopRows.push({ crop: CROP_IDS[i], rect: { x: px + 8, y, w: pw - 16, h: 60 } });
  }
  for (let i = 0; i < TOOLS.length; i++) {
    regions.toolbar.push({ tool: TOOLS[i], rect: { x: 16 + i * 116, y: CANVAS_HEIGHT - TOOLBAR_HEIGHT + 8, w: 108, h: 56 } });
  }
  return regions;
}

export function pointInRect(p, rect) {
  return p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
}
