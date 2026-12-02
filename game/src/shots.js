// Golden Sprout — screenshot staging. ?shot=garden|watering|harvest|night
// &seed=N rebuilds one fixed scene from the design spec, paints it twice and
// raises window.__shotReady so a headless capture knows the frame is done.
// Nothing here runs during normal play.

import { createWorld, emptyBed } from './world.js';
import { drawScene } from './render.js';

// A compact bed layout: 24 entries, row-major, null for an empty bed or
// { crop, growth, moisture, weed, pest }.
function layBeds(state, layout) {
  for (let i = 0; i < layout.length; i++) {
    const spec = layout[i];
    if (!spec) {
      state.beds[i] = emptyBed();
      continue;
    }
    state.beds[i] = {
      crop: spec.crop,
      growth: spec.growth,
      moisture: spec.moisture ?? 0.7,
      weed: !!spec.weed,
      pest: !!spec.pest,
      pestDays: spec.pest ? 1 : 0,
      withered: false,
    };
  }
}

function baseShot(name, seed, dayIndex, timeOfDay, coins, seeds, harvested, tool, gardener, water) {
  const state = createWorld(seed);
  state.phase = 'play';
  state.dayIndex = dayIndex;
  state.timeOfDay = timeOfDay;
  state.coins = coins;
  state.seeds = { ...seeds };
  state.harvested = { ...harvested };
  state.tool = tool;
  state.water = water;
  state.best = Math.max(coins, 268);
  state.gardener.x = gardener.x;
  state.gardener.y = gardener.y;
  state.gardener.tx = gardener.x;
  state.gardener.ty = gardener.y;
  state.gardener.facing = gardener.facing ?? 1;
  state.raining = false;
  state.rainUntil = -1;
  state.animTime = 1.6;
  return state;
}

const R = (growth, moisture) => ({ crop: 'radish', growth, moisture });
const C = (growth, moisture) => ({ crop: 'carrot', growth, moisture });
const P = (growth, moisture) => ({ crop: 'pumpkin', growth, moisture });

function stageGarden(seed) {
  // Spring day 2, morning. Radishes nearly ready, carrots sprouting,
  // pumpkins just in; a weed and a pest to spot.
  const state = baseShot('garden', seed, 1, 0.22, 46, { radish: 2, carrot: 3, pumpkin: 1 },
    { radish: 4, carrot: 1, pumpkin: 0 }, 'can', { x: 420, y: 470 }, 7);
  layBeds(state, [
    R(0.92, 0.8), R(0.88, 0.7), { ...C(0.35, 0.6), weed: true }, C(0.42, 0.8), P(0.12, 0.7), P(0.08, 0.6),
    R(0.95, 0.8), C(0.3, 0.7), R(0.85, 0.6), { ...P(0.15, 0.7), pest: true }, C(0.38, 0.8), R(0.9, 0.7),
    C(0.45, 0.8), P(0.1, 0.6), R(0.82, 0.7), C(0.33, 0.8), P(0.18, 0.7), C(0.4, 0.6),
    R(0.87, 0.2), C(0.36, 0.8), P(0.14, 0.7), R(0.93, 0.8), C(0.31, 0.7), P(0.11, 0.6),
  ]);
  state.toast = { text: 'Planted a Radish seed. Water it!', until: Infinity };
  return state;
}

function stageWatering(seed) {
  // Summer day 3, midday. The gardener is mid-watering: can tilted, droplets
  // falling onto a dry bed; dry plots carry water-drop markers.
  const state = baseShot('watering', seed, 8, 0.35, 98, { radish: 1, carrot: 2, pumpkin: 2 },
    { radish: 9, carrot: 6, pumpkin: 1 }, 'can', { x: 255, y: 320, facing: 1 }, 6);
  layBeds(state, [
    R(1, 0.8), R(0.9, 0.15), C(0.7, 0.6), C(0.55, 0.2), P(0.4, 0.7), P(0.3, 0.15),
    C(1, 0.8), { ...P(0.5, 0.6), weed: true }, R(0.95, 0.7), C(0.65, 0.2), P(0.35, 0.6), R(1, 0.8),
    P(0.45, 0.15), C(0.8, 0.7), R(0.88, 0.6), P(0.3, 0.2), C(0.6, 0.7), { ...P(0.5, 0.6), pest: true },
    C(0.75, 0.7), P(0.4, 0.15), R(1, 0.8), C(0.7, 0.6), P(0.55, 0.2), C(0.85, 0.7),
  ]);
  // The bed being watered right now (row 1, column 2, just ahead of the
  // gardener): half wet, can tilted, droplets falling.
  state.beds[8].moisture = 0.5;
  state.gardener.watering = 999;
  state.gardener.waterBed = 8;
  state.toast = { text: 'Watered the bed. The crop can grow now.', until: Infinity };
  return state;
}

function stageHarvest(seed) {
  // Autumn day 3. Ripe pumpkins and carrots sparkle, the basket is full and
  // the festival goal bar sits near 70%.
  const state = baseShot('harvest', seed, 14, 0.3, 212, { radish: 4, carrot: 2, pumpkin: 0 },
    { radish: 18, carrot: 12, pumpkin: 5 }, 'trowel', { x: 640, y: 330, facing: -1 }, 8);
  layBeds(state, [
    P(1, 0.8), C(1, 0.7), R(1, 0.8), P(0.85, 0.6), C(1, 0.7), P(1, 0.8),
    C(0.9, 0.7), P(1, 0.8), R(0.95, 0.6), C(1, 0.7), P(0.8, 0.6), R(1, 0.8),
    P(1, 0.7), C(0.88, 0.6), R(0.9, 0.7), P(1, 0.8), C(1, 0.6), P(0.75, 0.6),
    R(1, 0.8), C(0.92, 0.7), P(1, 0.6), R(0.85, 0.7), C(1, 0.8), P(0.9, 0.6),
  ]);
  state.toast = { text: 'Harvested a Pumpkin for 33 coins (season bonus!)', until: Infinity };
  return state;
}

function stageNight(seed) {
  // Winter night. Moon, stars and fireflies over mature crops; the gardener
  // holds the can by the beds.
  const state = baseShot('night', seed, 20, 0.88, 268, { radish: 1, carrot: 1, pumpkin: 1 },
    { radish: 26, carrot: 19, pumpkin: 9 }, 'can', { x: 520, y: 470, facing: 1 }, 9);
  layBeds(state, [
    R(1, 0.6), C(1, 0.5), null, P(1, 0.6), C(0.9, 0.5), R(1, 0.6),
    P(0.85, 0.5), R(1, 0.6), C(1, 0.5), null, P(1, 0.6), C(0.95, 0.5),
    C(1, 0.6), P(0.9, 0.5), R(1, 0.6), C(1, 0.5), null, P(1, 0.6),
    R(0.95, 0.5), C(1, 0.6), P(1, 0.5), R(1, 0.6), C(0.9, 0.5), P(1, 0.6),
  ]);
  state.toast = { text: 'Winter night — crops rest until morning.', until: Infinity };
  return state;
}

const STAGES = { garden: stageGarden, watering: stageWatering, harvest: stageHarvest, night: stageNight };

// Build the staged world for a shot name, or null for an unknown name.
export function stageShot(name, seed) {
  const build = STAGES[name];
  if (!build) return null;
  return build(seed);
}

// Paint the staged scene twice (the capture harness asks for two paints)
// and signal readiness.
export function renderShot(ctx, name, seed) {
  const state = stageShot(name, seed);
  if (!state) return null;
  drawScene(ctx, state);
  drawScene(ctx, state);
  window.__shotReady = true;
  return state;
}
