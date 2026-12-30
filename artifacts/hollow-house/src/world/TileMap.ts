import { MAP_HEIGHT, MAP_WIDTH, WILDS_ROW } from '../config/Constants';
import { HAUNTS } from '../data/danger';
import { CollisionGrid } from './CollisionGrid';

const HOUSE_WIDTH = 30;
const wallRow = '#'.repeat(HOUSE_WIDTH);
const upper = '#.........#.........#........#';
const upperOpenA = '#...................#........#';
const upperOpenB = '#............................#';
const yard = ','.repeat(HOUSE_WIDTH);

const LANDMARK_CLEARINGS = [
  { x: 34, y: 29, w: 9, h: 11 },  // hardware store
  { x: 23, y: 58, w: 12, h: 11 }, // old chapel
  { x: 56, y: 41, w: 12, h: 14 }, // abandoned library
];

const FOREST_SUPPLIES = [
  { x: 7, y: 29 },  // fallen logs
  { x: 13, y: 44 }, // old stumps
  { x: 5, y: 41 },  // wild berries
];

const FIXED_OBJECTS = [
  ...FOREST_SUPPLIES,
  { x: 31, y: 30 }, // broken masonry
  { x: 31, y: 38 }, // torn awning
  { x: 29, y: 39 }, // toppled shelves
];

const TRAIL_SEGMENTS = [
  [{ x: 24, y: 20 }, { x: 24, y: 26 }],
  [{ x: 24, y: 26 }, { x: 28, y: 26 }],
  [{ x: 28, y: 26 }, { x: 28, y: 63 }],
  [{ x: 28, y: 34 }, { x: 34, y: 34 }],
  [{ x: 28, y: 49 }, { x: 53, y: 49 }],
  [{ x: 53, y: 48 }, { x: 53, y: 49 }],
  [{ x: 53, y: 48 }, { x: 56, y: 48 }],
  [{ x: 28, y: 63 }, { x: 35, y: 63 }],
  // Narrow, worn spurs make the existing forest supplies reachable.
  [{ x: 7, y: 29 }, { x: 28, y: 29 }],
  [{ x: 7, y: 29 }, { x: 7, y: 41 }],
  [{ x: 7, y: 41 }, { x: 13, y: 41 }],
  [{ x: 13, y: 41 }, { x: 13, y: 44 }],
];

function segmentDistance(x: number, y: number, a: { x: number; y: number }, b: { x: number; y: number }): number {
  if (a.x === b.x) return Math.abs(x - a.x) + Math.max(a.y - y, 0, y - b.y);
  if (a.y === b.y) return Math.abs(y - a.y) + Math.max(a.x - x, 0, x - b.x);
  return Math.min(Math.abs(x - a.x) + Math.abs(y - b.y), Math.abs(x - b.x) + Math.abs(y - a.y));
}

function onProtectedTrail(x: number, y: number): boolean {
  return TRAIL_SEGMENTS.some(([a, b]) => segmentDistance(x, y, a, b) <= 1);
}

function inSupplyClearing(x: number, y: number): boolean {
  return FIXED_OBJECTS.some((object) => Math.abs(x - object.x) <= 1 && Math.abs(y - object.y) <= 1);
}

function isHauntTile(x: number, y: number): boolean {
  return HAUNTS.some((haunt) => haunt.x === x && haunt.y === y);
}

/** Stable tile hash for authored-looking variation without runtime randomness. */
function variation(x: number, y: number, salt = 0): number {
  const value = Math.sin((x + salt * 19.19) * 127.1 + (y - salt * 7.31) * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function inLandmarkClearing(x: number, y: number): boolean {
  return LANDMARK_CLEARINGS.some((area) =>
    x >= area.x - 2 && x < area.x + area.w + 2 &&
    y >= area.y - 2 && y < area.y + area.h + 2);
}

/**
 * The home sits behind a tree line. A long, winding footpath leads to three
 * separated ruins; clearings keep each landmark readable and reachable.
 */
function wilds(): string[] {
  const rows = Array.from({ length: MAP_HEIGHT - WILDS_ROW }, () => Array<string>(MAP_WIDTH).fill(','));
  const set = (x: number, y: number, c: string) => {
    if (x >= 0 && x < MAP_WIDTH && y >= WILDS_ROW && y < MAP_HEIGHT) rows[y - WILDS_ROW][x] = c;
  };
  const ruin = (x1: number, y1: number, x2: number, y2: number) => {
    for (let y = y1; y <= y2; y++)
      for (let x = x1; x <= x2; x++) set(x, y, x === x1 || x === x2 || y === y1 || y === y2 ? 'r' : '_');
  };
  const vertical = (x: number, y1: number, y2: number) => {
    for (let y = y1; y <= y2; y++) set(x, y, ':');
  };
  const horizontal = (y: number, x1: number, x2: number) => {
    for (let x = x1; x <= x2; x++) set(x, y, ':');
  };

  // A broken footpath winds out from the porch, reaches the store first, then
  // continues to the library and branches south to the chapel.
  vertical(24, 20, 26);
  horizontal(26, 24, 28);
  vertical(28, 26, 63);
  horizontal(34, 28, 33);
  horizontal(49, 28, 53);
  vertical(53, 48, 49);
  horizontal(48, 53, 55);
  horizontal(63, 28, 35);

  // The hardware store is a detour beside the main trail.
  ruin(34, 29, 42, 39);
  set(34, 34, '_');

  // A remote library sits east of the crossroads.
  ruin(56, 41, 67, 54);
  set(56, 48, '_');

  // The chapel is the far southern destination, beyond another stretch of woods.
  ruin(23, 58, 34, 68);
  set(34, 63, '_');

  // Keep the porch approach, ruin entrances, supplies, and their connecting
  // three-tile trails open. Trees elsewhere gather into irregular thickets.
  for (let y = 20; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (rows[y - WILDS_ROW][x] !== ',' || inLandmarkClearing(x, y) ||
        onProtectedTrail(x, y) || inSupplyClearing(x, y) || isHauntTile(x, y)) continue;
      if (y === 20) {
        if (x < 22 || x > 26) set(x, y, 'T');
        continue;
      }
      const grove = variation(Math.floor(x / 7), Math.floor(y / 6), 3) > 0.48;
      const treeChance = grove ? 0.48 : 0.09;
      if (variation(x, y, 5) < treeChance) set(x, y, 'T');
    }
  }

  // Walkable undergrowth thickens beside the tree clusters, while trails and
  // landmark interiors stay visually clear enough to read at native scale.
  for (let y = 21; y < MAP_HEIGHT - 1; y++) {
    for (let x = 1; x < MAP_WIDTH - 1; x++) {
      const tile = rows[y - WILDS_ROW][x];
      if (tile !== ',') continue;
      const insideClearing = LANDMARK_CLEARINGS.some((area) =>
        x >= area.x && x < area.x + area.w && y >= area.y && y < area.y + area.h);
      if (insideClearing || inLandmarkClearing(x, y) || onProtectedTrail(x, y) || inSupplyClearing(x, y)) continue;
      let nearbyTrees = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++)
          if (rows[y + dy - WILDS_ROW]?.[x + dx] === 'T') nearbyTrees++;
      const coverChance = nearbyTrees >= 4 ? 0.38 : nearbyTrees > 0 ? 0.24 : 0.12;
      const detail = variation(x, y, 11);
      if (detail >= coverChance) continue;
      const kind = variation(x, y, 13);
      const abandonedField = x < 22 && y >= 22 && y <= 44;
      const libraryApproach = x >= 48 && x < 56 && y >= 38 && y <= 57;
      if (abandonedField && kind < 0.22) set(x, y, 'c');
      else if (libraryApproach && kind < 0.2) set(x, y, 'b');
      else set(x, y, kind < 0.30 ? 's' : kind < 0.46 ? 'f' : kind < 0.70 ? 'g' : 'd');
    }
  }

  return rows.map((r) => r.join(''));
}

/** # wall, . floor, , grass. Doors are objects, so their tiles are floor here. */
const HOUSE_ROWS: string[] = [
  wallRow,
  upper, upper,
  upperOpenB, upperOpenA,
  upper, upper,
  '####..########..########.#####',
  upper, upper, upper,
  '#............................#',
  '#............................#',
  upper, upper,
  '########################.#####',
  yard, yard, yard, yard,
];
export const HOUSE_LAYOUT: string[] = [
  ...HOUSE_ROWS.map((row, y) => row.padEnd(MAP_WIDTH, 'T')),
  ...wilds(),
];

/** Tree tiles become persistent world objects instead of permanent map blockers. */
export const TREE_TILES = HOUSE_LAYOUT.flatMap((row, y) =>
  [...row].flatMap((tile, x) => tile === 'T' ? [{ x, y }] : []));
/** Only the exterior woodland is interactive; the trees around the house stay decorative map blockers. */
export const CLEARABLE_TREE_TILES = TREE_TILES.filter(({ y }) => y >= WILDS_ROW);

export function buildGrid(layout = HOUSE_LAYOUT): CollisionGrid {
  const grid = new CollisionGrid(MAP_WIDTH, MAP_HEIGHT);
  layout.forEach((row, y) => [...row].forEach((c, x) => { if ('#rT'.includes(c)) grid.setBlocked(x, y, true); }));
  return grid;
}
