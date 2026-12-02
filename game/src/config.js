// Golden Sprout — shared constants: canvas layout, crops, seasons, tools.
// Every number the world and the renderer agree on lives here, so a tweak
// in one place moves both the logic and the picture.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const TOP_BAR_HEIGHT = 72;
export const TOOLBAR_HEIGHT = 72;
export const SIDE_PANEL_X = 976;
export const SIDE_PANEL_WIDTH = 304;

// The garden strip: sky above the fence, grass below it.
export const SKY_BOTTOM = 182;
export const FENCE_Y = 188;

// Beds grid: 6 columns x 4 rows.
export const BED_COLS = 6;
export const BED_ROWS = 4;
export const BED_WIDTH = 100;
export const BED_HEIGHT = 62;
export const BED_GAP_X = 14;
export const BED_GAP_Y = 16;
export const BEDS_ORIGIN_X = 36;
export const BEDS_ORIGIN_Y = 200;

// Pond, right of the beds.
export const POND = { x: 742, y: 236, w: 214, h: 168 };
export const SCARECROW = { x: 856, y: 508 };

// Gardener roaming bounds inside the garden.
export const WALK_MIN_X = 28;
export const WALK_MAX_X = 956;
export const WALK_MIN_Y = 196;
export const WALK_MAX_Y = 626;
export const GARDENER_SPEED = 150;

// Game rules.
export const GOAL_COINS = 300;
export const DAYS_PER_SEASON = 6;
export const SEASONS_PER_YEAR = 4;
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS_PER_YEAR; // 24
export const DAY_LENGTH_SECONDS = 90; // real seconds per in-game day
export const CAN_CAPACITY = 10; // waterings per full can
export const START_COINS = 20;
export const START_SEEDS = { radish: 3, carrot: 2, pumpkin: 1 };
export const DRY_DAYS = 1.5; // days of daylight for wet soil to dry out
export const RAIN_CHANCE = 0.22;
export const WEED_CHANCE = 0.1;
export const PEST_CHANCE = 0.08;
export const PEST_CHANCE_SUMMER = 0.16;
export const PEST_NIBBLE = 0.18; // growth lost per day a pest stays
export const PEST_WITHER_DAYS = 2; // days with a pest before the crop withers
export const SEASON_BONUS = 1.5; // +50% sale price in the crop's own season

export const SEASONS = [
  { name: 'Spring', short: 'Spr', grass: '#7cc35e', grassDark: '#68ad4e', hill: '#5da244', sky: ['#a8dcff', '#d8f0ff'] },
  { name: 'Summer', short: 'Sum', grass: '#57a047', grassDark: '#478a3a', hill: '#3f8a37', sky: ['#7ec8f5', '#cfeeff'] },
  { name: 'Autumn', short: 'Aut', grass: '#b3923f', grassDark: '#9c7c33', hill: '#8a6d2c', sky: ['#f7c98a', '#ffe9c4'] },
  { name: 'Winter', short: 'Win', grass: '#cfd8d3', grassDark: '#b9c6bf', hill: '#a9b8b2', sky: ['#b9c8e8', '#e4ecf7'] },
];

export const CROPS = {
  radish: {
    id: 'radish', name: 'Radish', cost: 2, sell: 5, growDays: 2, season: 0,
    color: '#e2546e', dark: '#b23a52', leaf: '#3f9e4d', loves: 'Spring',
  },
  carrot: {
    id: 'carrot', name: 'Carrot', cost: 4, sell: 10, growDays: 3, season: 1,
    color: '#f07f2e', dark: '#c85f16', leaf: '#4caf50', loves: 'Summer',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Pumpkin', cost: 8, sell: 22, growDays: 4, season: 2,
    color: '#f5a623', dark: '#d18a12', leaf: '#3e8e41', loves: 'Autumn',
  },
};
export const CROP_IDS = ['radish', 'carrot', 'pumpkin'];

// Toolbar tools, in slot order. The first three are seed packets.
export const TOOLS = ['radish', 'carrot', 'pumpkin', 'can', 'trowel'];
export const TOOL_LABELS = {
  radish: 'Radish Seed',
  carrot: 'Carrot Seed',
  pumpkin: 'Pumpkin Seed',
  can: 'Watering Can',
  trowel: 'Trowel',
};

// Time-of-day bands, as fractions of one in-game day.
export const DAY_BANDS = [
  { until: 0.35, label: 'Morning' },
  { until: 0.6, label: 'Midday' },
  { until: 0.75, label: 'Afternoon' },
  { until: 0.85, label: 'Dusk' },
  { until: 1.01, label: 'Night' },
];

// Bed rectangle for column c, row r.
export function bedRect(c, r) {
  return {
    x: BEDS_ORIGIN_X + c * (BED_WIDTH + BED_GAP_X),
    y: BEDS_ORIGIN_Y + r * (BED_HEIGHT + BED_GAP_Y),
    w: BED_WIDTH,
    h: BED_HEIGHT,
  };
}

export function bedIndex(c, r) {
  return r * BED_COLS + c;
}
