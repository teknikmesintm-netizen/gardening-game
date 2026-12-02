// Golden Sprout — the game world: pure logic, no DOM, no canvas.
// A world is plain data plus these functions, so the same code runs in the
// browser and in a Node smoke test. All randomness flows through one seeded
// generator, which makes screenshot scenes deterministic.

import {
  BED_COLS, BED_ROWS, CAN_CAPACITY, CROPS, CROP_IDS, DAY_LENGTH_SECONDS,
  DAYS_PER_SEASON, DRY_DAYS, GOAL_COINS, PEST_CHANCE, PEST_CHANCE_SUMMER,
  PEST_NIBBLE, PEST_WITHER_DAYS, RAIN_CHANCE, SEASON_BONUS, SEASONS,
  START_COINS, START_SEEDS, TOTAL_DAYS, WEED_CHANCE,
} from './config.js';
import { createRng } from './random.js';

export function seasonIndex(dayIndex) {
  return Math.min(SEASONS.length - 1, Math.floor(dayIndex / DAYS_PER_SEASON));
}

export function seasonName(dayIndex) {
  return SEASONS[seasonIndex(dayIndex)].name;
}

export function dayInSeason(dayIndex) {
  return (dayIndex % DAYS_PER_SEASON) + 1;
}

export function daysLeft(dayIndex) {
  return Math.max(0, TOTAL_DAYS - dayIndex);
}

export function timeLabel(timeOfDay) {
  if (timeOfDay < 0.35) return 'Morning';
  if (timeOfDay < 0.6) return 'Midday';
  if (timeOfDay < 0.75) return 'Afternoon';
  if (timeOfDay < 0.85) return 'Dusk';
  return 'Night';
}

export function isDaylight(timeOfDay) {
  return timeOfDay < 0.75;
}

export function isDusk(timeOfDay) {
  return timeOfDay >= 0.75 && timeOfDay < 0.85;
}

export function isNight(timeOfDay) {
  return timeOfDay >= 0.85;
}

// Growth speed multiplier for the current light: full in daylight, half at
// dusk, nothing at night.
export function growthRateAt(timeOfDay) {
  if (isDaylight(timeOfDay)) return 1;
  if (isDusk(timeOfDay)) return 0.5;
  return 0;
}

// Sale price of a crop on a given day: +50% (rounded) in its own season.
export function sellPrice(cropId, dayIndex) {
  const crop = CROPS[cropId];
  if (seasonIndex(dayIndex) === crop.season) return Math.round(crop.sell * SEASON_BONUS);
  return crop.sell;
}

export function isSeasonBonus(cropId, dayIndex) {
  return seasonIndex(dayIndex) === CROPS[cropId].season;
}

export function emptyBed() {
  return { crop: null, growth: 0, moisture: 0, weed: false, pest: false, pestDays: 0, withered: false };
}

export function createWorld(seed) {
  const rng = createRng(seed);
  const beds = [];
  for (let i = 0; i < BED_COLS * BED_ROWS; i++) beds.push(emptyBed());

  // Decorative garden layout, fixed by the seed: clouds, flowers, stars.
  const clouds = [];
  for (let i = 0; i < 5; i++) {
    clouds.push({ x: rng.range(0, 1280), y: rng.range(84, 158), s: rng.range(0.7, 1.4), speed: rng.range(4, 10) });
  }
  const flowers = [];
  const flowerColors = ['#ff6b9d', '#ffd93d', '#c77dff', '#ff8fa3', '#ffffff'];
  for (let i = 0; i < 42; i++) {
    const edge = rng.pick(['bottom', 'bottom', 'left', 'right']);
    let x, y;
    if (edge === 'bottom') { x = rng.range(20, 960); y = rng.range(540, 632); }
    else if (edge === 'left') { x = rng.range(8, 28); y = rng.range(200, 620); }
    else { x = rng.range(962, 972); y = rng.range(200, 500); }
    flowers.push({ x, y, color: rng.pick(flowerColors), s: rng.range(0.8, 1.3) });
  }
  const stars = [];
  for (let i = 0; i < 70; i++) {
    stars.push({ x: rng.range(0, 1280), y: rng.range(74, 176), r: rng.range(0.6, 1.8), tw: rng.range(0, 6.28) });
  }
  const fireflies = [];
  for (let i = 0; i < 14; i++) {
    fireflies.push({ x: rng.range(40, 940), y: rng.range(220, 600), p: rng.range(0, 6.28), s: rng.range(0.4, 1) });
  }

  return {
    seed,
    rng,
    phase: 'title', // title | play | paused | win | lose
    dayIndex: 0,
    timeOfDay: 0.22,
    coins: START_COINS,
    seeds: { ...START_SEEDS },
    harvested: { radish: 0, carrot: 0, pumpkin: 0 },
    water: CAN_CAPACITY,
    tool: 'can',
    beds,
    gardener: { x: 480, y: 560, tx: 480, ty: 560, facing: 1, moving: false, watering: 0, waterBed: -1, pending: null },
    rainUntil: -1,
    raining: false,
    toast: null,
    animTime: 0,
    best: 0,
    clouds,
    flowers,
    stars,
    fireflies,
  };
}

export function totalHarvested(state) {
  return CROP_IDS.reduce((sum, id) => sum + state.harvested[id], 0);
}

export function stageOf(bed) {
  if (!bed.crop) return 'empty';
  if (bed.withered) return 'withered';
  if (bed.growth >= 1) return 'mature';
  if (bed.growth >= 0.55) return 'growing';
  if (bed.growth >= 0.2) return 'sprout';
  return 'seed';
}

export function showToast(state, text, seconds = 4) {
  state.toast = { text, until: state.animTime + seconds };
}

export function plantCrop(state, bedIndex, cropId) {
  const bed = state.beds[bedIndex];
  const crop = CROPS[cropId];
  if (!bed || !crop) return { ok: false, message: 'No such bed.' };
  if (bed.crop) return { ok: false, message: 'That bed is already planted.' };
  if (state.seeds[cropId] <= 0) return { ok: false, message: `No ${crop.name} seeds left — buy more in the shop!` };
  state.seeds[cropId] -= 1;
  bed.crop = cropId;
  bed.growth = 0;
  bed.withered = false;
  bed.weed = false;
  bed.pest = false;
  bed.pestDays = 0;
  showToast(state, `Planted a ${crop.name} seed. Water it!`);
  return { ok: true, message: `Planted a ${crop.name} seed.` };
}

export function waterBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed) return { ok: false, message: 'No such bed.' };
  if (!bed.crop) return { ok: false, message: 'Nothing planted in that bed yet.' };
  if (bed.moisture >= 0.99) return { ok: false, message: 'That soil is already wet.' };
  if (state.water <= 0) return { ok: false, message: 'The can is empty — refill it at the pond!' };
  state.water -= 1;
  bed.moisture = 1;
  state.gardener.watering = 0.7;
  state.gardener.waterBed = bedIndex;
  return { ok: true, message: 'Watered the bed. The crop can grow now.' };
}

export function clearBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed) return { ok: false, message: 'No such bed.' };
  if (bed.withered) {
    const name = CROPS[bed.crop].name;
    state.beds[bedIndex] = emptyBed();
    state.beds[bedIndex].moisture = 0.4;
    showToast(state, `Cleared the withered ${name}. The bed is free again.`);
    return { ok: true, message: 'Cleared the withered plant.' };
  }
  if (bed.pest) {
    bed.pest = false;
    bed.pestDays = 0;
    showToast(state, 'Shooed the aphids away. The crop can breathe again.');
    return { ok: true, message: 'Removed the aphids.' };
  }
  if (bed.weed) {
    bed.weed = false;
    showToast(state, 'Pulled the weed. The crop grows at full speed again.');
    return { ok: true, message: 'Pulled the weed.' };
  }
  return { ok: false, message: 'Nothing to clear in that bed.' };
}

export function harvestBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed || !bed.crop) return { ok: false, message: 'Nothing to harvest there.' };
  if (bed.withered) return { ok: false, message: 'That plant withered. Clear it with the trowel.' };
  if (bed.growth < 1) return { ok: false, message: 'Not ripe yet — keep watering it.' };
  const crop = CROPS[bed.crop];
  const price = sellPrice(bed.crop, state.dayIndex);
  const bonus = isSeasonBonus(bed.crop, state.dayIndex);
  state.coins += price;
  state.harvested[bed.crop] += 1;
  const name = crop.name;
  state.beds[bedIndex] = emptyBed();
  state.beds[bedIndex].moisture = 0.4;
  const text = bonus
    ? `Harvested a ${name} for ${price} coins (season bonus!)`
    : `Harvested a ${name} for ${price} coins.`;
  showToast(state, text);
  return { ok: true, message: text, coins: price, bonus };
}

// One click on a bed with the tool in hand. A ripe crop is always harvested
// first, whatever the tool is; otherwise the tool does its job.
export function useToolOnBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed) return { ok: false, message: 'No such bed.' };
  if (bed.crop && !bed.withered && bed.growth >= 1) return harvestBed(state, bedIndex);
  if (state.tool === 'can') return waterBed(state, bedIndex);
  if (state.tool === 'trowel') return clearBed(state, bedIndex);
  return plantCrop(state, bedIndex, state.tool);
}

export function buySeed(state, cropId) {
  const crop = CROPS[cropId];
  if (!crop) return { ok: false, message: 'No such seed.' };
  if (state.coins < crop.cost) {
    showToast(state, `Not enough coins for ${crop.name} seeds (${crop.cost} needed).`);
    return { ok: false, message: 'Not enough coins.' };
  }
  state.coins -= crop.cost;
  state.seeds[cropId] += 1;
  showToast(state, `Bought a ${crop.name} seed for ${crop.cost} coins.`);
  return { ok: true, message: `Bought a ${crop.name} seed.` };
}

export function refillCan(state) {
  if (state.water >= CAN_CAPACITY) return { ok: false, message: 'The can is already full.' };
  state.water = CAN_CAPACITY;
  showToast(state, 'Refilled the watering can at the pond.');
  return { ok: true, message: 'Can refilled.' };
}

// Roll the weather for the day that just began: a rain shower waters every
// bed for free. No rain in Winter.
export function rollWeather(state) {
  state.rainUntil = -1;
  state.raining = false;
  if (seasonIndex(state.dayIndex) === 3) return;
  if (state.rng.chance(RAIN_CHANCE)) {
    state.rainUntil = 0.45;
    state.raining = true;
    showToast(state, 'Rain shower! Every bed is watered for free.');
  }
}

// What happens when one day ends and the next begins: weeds and aphids move
// in, pests nibble, and the year may end.
export function endOfDay(state) {
  const season = seasonIndex(state.dayIndex);
  for (const bed of state.beds) {
    if (!bed.crop || bed.withered) continue;
    const hadPest = bed.pest;
    if (season !== 3) {
      if (!bed.weed && state.rng.chance(WEED_CHANCE)) bed.weed = true;
      const pestChance = season === 1 ? PEST_CHANCE_SUMMER : PEST_CHANCE;
      if (!bed.pest && state.rng.chance(pestChance)) {
        bed.pest = true;
        bed.pestDays = 0;
      }
    }
    // Only a pest that was already there eats: one that just arrived
    // settles in and starts nibbling tomorrow.
    if (bed.pest && hadPest) {
      bed.pestDays += 1;
      bed.growth = Math.max(0, bed.growth - PEST_NIBBLE);
      if (bed.pestDays >= PEST_WITHER_DAYS) {
        bed.withered = true;
        bed.pest = false;
        showToast(state, 'A crop withered under the aphids! Clear it with the trowel.');
      }
    }
  }
  state.dayIndex += 1;
  state.timeOfDay = 0.05;
  if (state.dayIndex >= TOTAL_DAYS) {
    state.phase = state.coins >= GOAL_COINS ? 'win' : 'lose';
    return;
  }
  rollWeather(state);
  const s = seasonName(state.dayIndex);
  if (dayInSeason(state.dayIndex) === 1) {
    showToast(state, `${s} has arrived! ${CROPS[CROP_IDS.find((id) => CROPS[id].season === seasonIndex(state.dayIndex))].name}s pay +50% now.`);
  } else {
    showToast(state, `Day ${state.dayIndex + 1} of ${TOTAL_DAYS} — ${s}, day ${dayInSeason(state.dayIndex)}.`);
  }
}

// Advance the clock by dt real seconds: daylight, growth, drying soil,
// rain, the gardener walking to a clicked bed, and day rollover.
export function tick(state, dt) {
  state.animTime += dt;
  for (const cloud of state.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x > 1330) cloud.x = -90;
  }
  const g = state.gardener;
  if (g.watering > 0) g.watering = Math.max(0, g.watering - dt);

  // Walk toward the click target, then do the queued bed action on arrival.
  const dx = g.tx - g.x;
  const dy = g.ty - g.y;
  const dist = Math.hypot(dx, dy);
  const SPEED = 150;
  g.moving = dist > 4;
  if (g.moving) {
    const step = Math.min(dist, SPEED * dt);
    g.x += (dx / dist) * step;
    g.y += (dy / dist) * step;
    if (Math.abs(dx) > 6) g.facing = dx > 0 ? 1 : -1;
    if (dist <= 34 && g.pending !== null) {
      const bedIndex = g.pending;
      g.pending = null;
      useToolOnBed(state, bedIndex);
    }
  } else if (g.pending !== null) {
    const bedIndex = g.pending;
    g.pending = null;
    useToolOnBed(state, bedIndex);
  }

  // Rain keeps every bed soaked while it lasts.
  if (state.raining) {
    for (const bed of state.beds) if (bed.crop) bed.moisture = 1;
  }

  // Growth and drying, driven by the light.
  const rate = growthRateAt(state.timeOfDay);
  for (const bed of state.beds) {
    if (!bed.crop || bed.withered) continue;
    if (bed.moisture > 0 && rate > 0) {
      const weedSlow = bed.weed ? 0.5 : 1;
      bed.growth = Math.min(1, bed.growth + (dt * rate * weedSlow) / (DAY_LENGTH_SECONDS * CROPS[bed.crop].growDays));
    }
    if (isDaylight(state.timeOfDay) && bed.moisture > 0) {
      bed.moisture = Math.max(0, bed.moisture - dt / (DAY_LENGTH_SECONDS * DRY_DAYS));
    }
  }

  state.timeOfDay += dt / DAY_LENGTH_SECONDS;
  if (state.timeOfDay >= 1) {
    state.timeOfDay -= 1;
    endOfDay(state);
  }
  if (state.raining && state.timeOfDay >= state.rainUntil) state.raining = false;
  if (state.toast && state.animTime > state.toast.until) state.toast = null;
}
