// The mountain pass: a 60x27 tile grid split into nine regions (a 3x3 grid of
// 20x9 blocks), joined by one pass gap in every shared border. Region 1 is
// always the Pinefoot trailhead; the other eight regions draw their terrain
// from a seeded shuffle, so every seed lays the mountain out differently.
import { createRandom, int, pick, shuffle } from './random.js';

export const MAP_W = 60;
export const MAP_H = 27;
export const REGION_W = 20;
export const REGION_H = 9;

// Terrain table: name, floor tile, scatter obstacle and how dense it is.
export const TERRAINS = {
  meadow: { name: 'Greenhollow', floor: '.', scatter: '"', density: 0.03 },
  pinewood: { name: 'Wolfwood', floor: '.', scatter: '%', density: 0.12 },
  chasm: { name: 'The Chasm', floor: '.', scatter: '~', density: 0.10 },
  cave: { name: 'Darkhollow', floor: ':', scatter: '*', density: 0.07 },
  snow: { name: 'Snowfield', floor: '.', scatter: '*', density: 0.06 },
  ruins: { name: 'Old Ruins', floor: '.', scatter: '#', density: 0.05 },
  marsh: { name: 'Marshlight', floor: ',', scatter: '"', density: 0.05 },
  scree: { name: 'Scree Summit', floor: '.', scatter: '*', density: 0.09 },
  grove: { name: 'The Grove', floor: '.', scatter: '"', density: 0.08 },
};

export function regionOf(x, y) {
  return Math.floor(y / REGION_H) * 3 + Math.floor(x / REGION_W) + 1;
}

export function regionBounds(id) {
  const col = (id - 1) % 3;
  const row = Math.floor((id - 1) / 3);
  return { x0: col * REGION_W, y0: row * REGION_H, x1: col * REGION_W + REGION_W - 1, y1: row * REGION_H + REGION_H - 1 };
}

// A shared border between two regions: the line of wall tiles between them,
// plus the one gap tile that lets a traveller through. Vertical borders run
// at x = 19/20 and 39/40; horizontal ones at y = 8/9 and 17/18.
export function borders() {
  const list = [];
  for (const x of [19, 39]) {
    for (let r = 0; r < 3; r += 1) list.push({ vertical: true, x, y0: r * REGION_H, y1: r * REGION_H + REGION_H - 1 });
  }
  for (const y of [8, 17]) {
    for (let c = 0; c < 3; c += 1) list.push({ vertical: false, y, x0: c * REGION_W, x1: c * REGION_W + REGION_W - 1 });
  }
  return list;
}

export function generateWorld(seed) {
  const rng = createRandom(seed);
  // 60x27 of wall, then carve each region's floor.
  const grid = Array.from({ length: MAP_H }, () => Array(MAP_W).fill('#'));
  const terrains = shuffle(rng, ['pinewood', 'chasm', 'cave', 'snow', 'ruins', 'marsh', 'scree', 'grove']);
  const regions = [{ id: 1, terrain: 'meadow', name: 'Pinefoot' }];
  for (let id = 2; id <= 9; id += 1) {
    const key = terrains[id - 2];
    regions.push({ id, terrain: key, name: TERRAINS[key].name });
  }
  for (const region of regions) {
    const b = regionBounds(region.id);
    const t = TERRAINS[region.terrain];
    for (let y = b.y0; y <= b.y1; y += 1) {
      for (let x = b.x0; x <= b.x1; x += 1) {
        // Region edges stay wall except where a pass gap is cut below.
        const edge = x === b.x0 || x === b.x1 || y === b.y0 || y === b.y1;
        if (edge) continue;
        grid[y][x] = rng() < t.density ? t.scatter : t.floor;
      }
    }
  }
  // One pass gap per shared border, at a seeded spot along it.
  const gaps = [];
  for (const b of borders()) {
    if (b.vertical) {
      const y = int(rng, b.y0 + 1, b.y1 - 1);
      grid[y][b.x] = '.';
      grid[y][b.x + 1] = '.';
      gaps.push({ vertical: true, x: b.x, y });
    } else {
      const x = int(rng, b.x0 + 1, b.x1 - 1);
      grid[b.y][x] = '.';
      grid[b.y + 1][x] = '.';
      gaps.push({ vertical: false, y: b.y, x });
    }
  }
  return { grid, regions, gaps, rng };
}

// A random open floor tile inside a region (open = walkable floor, no item
// or creature on it yet). Chasm pools and dark floors count as open here;
// the walkability rules in main.js decide who may step on them.
export function randomOpenTile(world, regionId, rng, avoid) {
  const b = regionBounds(regionId);
  for (let tries = 0; tries < 300; tries += 1) {
    const x = int(rng, b.x0 + 1, b.x1 - 1);
    const y = int(rng, b.y0 + 1, b.y1 - 1);
    const tile = world.grid[y][x];
    if (tile !== '.' && tile !== ',' && tile !== ':') continue;
    if (avoid && avoid.some((p) => p.x === x && p.y === y)) continue;
    return { x, y };
  }
  return { x: b.x0 + 2, y: b.y0 + 2 };
}

export function regionName(world, id) {
  const region = world.regions.find((r) => r.id === id);
  return region ? region.name : '?';
}

export function regionTerrain(world, id) {
  const region = world.regions.find((r) => r.id === id);
  return region ? region.terrain : 'meadow';
}

// The pass changes on the way back: seal the gap the traveller just used
// (a landslide buries it) and crack a new gap open elsewhere on the same
// border, so the way home is never the way out. Returns a log line.
export function shiftPass(world, rng) {
  const gap = pick(rng, world.gaps);
  if (gap.vertical) {
    world.grid[gap.y][gap.x] = '#';
    world.grid[gap.y][gap.x + 1] = '#';
    let ny = gap.y;
    while (ny === gap.y) ny = int(rng, 1, MAP_H - 2);
    // Keep the new crack on the same border stretch (same region row).
    const row = Math.floor(gap.y / REGION_H);
    ny = row * REGION_H + int(rng, 1, REGION_H - 2);
    world.grid[ny][gap.x] = '.';
    world.grid[ny][gap.x + 1] = '.';
    gap.y = ny;
    return 'LANDSLIDE! The old pass is buried under rock -- a new crack opens further along the ridge.';
  }
  world.grid[gap.y][gap.x] = '#';
  world.grid[gap.y + 1][gap.x] = '#';
  const col = Math.floor(gap.x / REGION_W);
  const nx = col * REGION_W + int(rng, 1, REGION_W - 2);
  world.grid[gap.y][nx] = '.';
  world.grid[gap.y + 1][nx] = '.';
  gap.x = nx;
  return 'LANDSLIDE! The old pass is buried under rock -- a new crack opens further along the ridge.';
}
