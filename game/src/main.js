// Golden Sprout — boot and the main loop. Wires the canvas, the input and
// the world together: keyboard walking, click-to-use tools, the seed shop,
// the pond, pause and restart, and the screenshot staging mode.

import { CANVAS_HEIGHT, CANVAS_WIDTH, TOOLS, WALK_MAX_X, WALK_MAX_Y, WALK_MIN_X, WALK_MIN_Y, bedRect } from './config.js';
import { createInput } from './input.js';
import { buySeed, createWorld, refillCan, showToast, tick, useToolOnBed } from './world.js';
import { drawScene, hitRegions, pointInRect } from './render.js';
import { renderShot } from './shots.js';

const BEST_KEY = 'goldenSproutBestCoins';

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private mode or no storage: the game still plays.
  }
}

function freshSeed() {
  return (Date.now() % 2147483647) + 7;
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') || '1') || 1;

const input = createInput(canvas);
let state = createWorld(freshSeed());
state.best = loadBest();

if (shotName) {
  // Screenshot mode: stage the scene, paint it, and stop. The loop below
  // never runs, so the frame stays exactly as staged.
  const staged = renderShot(ctx, shotName, shotSeed);
  if (staged) state = staged;
} else {
  startLoop();
}

function startLoop() {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleKeys();
    handleClicks();
    if (state.phase === 'play') {
      moveGardenerByKeys(dt);
      tick(state, dt);
      if (state.coins > state.best) {
        state.best = state.coins;
        saveBest(state.best);
      }
    }
    drawScene(ctx, state);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function handleKeys() {
  // Number keys pick a tool.
  for (let i = 0; i < TOOLS.length; i++) {
    if (input.wasPressed(`Digit${i + 1}`)) state.tool = TOOLS[i];
  }
  if (input.wasPressed('KeyP')) {
    if (state.phase === 'play') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'play';
  }
  if (input.wasPressed('KeyR')) restart();
  if (input.wasPressed('Space') || input.wasPressed('Enter')) {
    if (state.phase === 'title') {
      state.phase = 'play';
      showToast(state, 'Plant a seed, water it, and harvest when it sparkles!');
    } else if (state.phase === 'win' || state.phase === 'lose') {
      restart();
    }
  }
}

function restart() {
  const best = state.best;
  state = createWorld(freshSeed());
  state.best = best;
  state.phase = 'play';
  showToast(state, 'A new year begins — Spring, day 1.');
}

function moveGardenerByKeys(dt) {
  const g = state.gardener;
  let vx = 0;
  let vy = 0;
  if (input.isDown('KeyA') || input.isDown('ArrowLeft')) vx -= 1;
  if (input.isDown('KeyD') || input.isDown('ArrowRight')) vx += 1;
  if (input.isDown('KeyW') || input.isDown('ArrowUp')) vy -= 1;
  if (input.isDown('KeyS') || input.isDown('ArrowDown')) vy += 1;
  if (vx === 0 && vy === 0) return;
  // Walking by hand cancels a queued walk-to-bed action.
  g.pending = null;
  const len = Math.hypot(vx, vy);
  const step = 150 * dt;
  g.tx = Math.max(WALK_MIN_X, Math.min(WALK_MAX_X, g.x + (vx / len) * step));
  g.ty = Math.max(WALK_MIN_Y, Math.min(WALK_MAX_Y, g.y + (vy / len) * step));
  g.x = g.tx;
  g.y = g.ty;
  g.facing = vx !== 0 ? Math.sign(vx) : g.facing;
}

function handleClicks() {
  for (const p of input.takeClicks()) {
    if (state.phase === 'title') {
      state.phase = 'play';
      showToast(state, 'Plant a seed, water it, and harvest when it sparkles!');
      continue;
    }
    if (state.phase === 'win' || state.phase === 'lose') {
      restart();
      continue;
    }
    if (state.phase !== 'play') continue;
    const regions = hitRegions(state);

    // Toolbar slots pick the tool.
    let handled = false;
    for (const slot of regions.toolbar) {
      if (pointInRect(p, slot.rect)) {
        state.tool = slot.tool;
        handled = true;
        break;
      }
    }
    if (handled) continue;

    // Seed shop: Buy buttons buy, the row itself picks the seed tool.
    for (const buy of regions.buy) {
      if (pointInRect(p, buy.rect)) {
        buySeed(state, buy.crop);
        handled = true;
        break;
      }
    }
    if (handled) continue;
    for (const row of regions.shopRows) {
      if (pointInRect(p, row.rect)) {
        state.tool = row.crop;
        handled = true;
        break;
      }
    }
    if (handled) continue;

    // The pond refills the can.
    if (pointInRect(p, regions.pond)) {
      refillCan(state);
      continue;
    }

    // A bed: walk over first if far away, then use the tool in hand.
    for (const bed of regions.beds) {
      if (!pointInRect(p, bed.rect)) continue;
      const rect = bedRect(bed.index % 6, Math.floor(bed.index / 6));
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h + 26;
      const g = state.gardener;
      const dist = Math.hypot(cx - g.x, cy - g.y);
      if (dist > 48) {
        g.tx = Math.max(WALK_MIN_X, Math.min(WALK_MAX_X, cx));
        g.ty = Math.max(WALK_MIN_Y, Math.min(WALK_MAX_Y, cy));
        g.pending = bed.index;
      } else {
        useToolOnBed(state, bed.index);
      }
      break;
    }
  }
}
