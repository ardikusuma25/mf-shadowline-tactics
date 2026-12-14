// The sundial hook. Each round the sun turns and every pillar and forest
// throws a two-tile indigo shadow in a new direction: E -> S -> W -> N.
// Attacking FROM shadow: +2 damage. Standing IN shadow: -2 damage taken.
// Next round's shadow is previewed as a dashed outline.

import { MAP_W, MAP_H } from './maps-and-objectives.js';

export const SUN_DIRS = [
  { name:'EAST',  dx:1,  dy:0,  arrow:'→' },
  { name:'SOUTH', dx:0,  dy:1,  arrow:'↓' },
  { name:'WEST',  dx:-1, dy:0,  arrow:'←' },
  { name:'NORTH', dx:0,  dy:-1, arrow:'↑' },
];

export const inBounds = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
export const terrainAt = (grid, x, y) => (inBounds(x, y) ? grid[y][x] : 'pillar');
export const key = (x, y) => x + ',' + y;

/** Tiles shadowed when shadows fall toward sunDirs[sunIdx]. */
export function shadowTiles(grid, sunIdx) {
  const d = SUN_DIRS[sunIdx % 4];
  const set = new Set();
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const t = grid[y][x];
    if (t !== 'pillar' && t !== 'forest') continue;
    for (let step = 1; step <= 2; step++) {
      const sx = x + d.dx * step, sy = y + d.dy * step;
      if (!inBounds(sx, sy)) break;
      if (grid[sy][sx] === 'pillar') break; // a pillar blocks the shadow
      set.add(key(sx, sy));
    }
  }
  return set;
}

export const moveCost = t =>
  t === 'water' || t === 'pillar' ? Infinity : t === 'forest' ? 2 : 1;
export const isPassable = t => moveCost(t) !== Infinity;

export const TERRAIN_INFO = {
  plain:  'Plain',
  forest: 'Forest — cover -2, move cost 2, casts shadow',
  high:   'High ground — +1 damage, Archer +1 range',
  water:  'Water — impassable; pushed in = drowns',
  pillar: 'Pillar — blocks movement, casts shadow',
  shrine: 'Shrine — heals 3 at round start',
  gate:   'Golden gate — seize it to win',
};
