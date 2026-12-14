// Dijkstra reachability with terrain costs, and attack-range tiles.
// Blue tiles = where a unit can move; red tiles = what it can strike.

import { MAP_W, MAP_H } from './maps-and-objectives.js';
import { inBounds, terrainAt, moveCost, key } from './shadow-and-terrain.js';
import { unitAt } from './heroes-and-foes.js';

export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

/** All tiles `unit` can reach this turn: Map key -> {x,y,cost,from}. */
export function reachable(grid, units, unit) {
  const best = new Map([[key(unit.x, unit.y), { x:unit.x, y:unit.y, cost:0, from:null }]]);
  const queue = [{ x:unit.x, y:unit.y, cost:0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = moveCost(terrainAt(grid, nx, ny));
      if (step === Infinity) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue; // cannot pass foes
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { x:nx, y:ny, cost, from:key(cur.x, cur.y) });
        queue.push({ x:nx, y:ny, cost });
      }
    }
  }
  // Ending on an occupied tile is not allowed.
  for (const [k, tile] of [...best]) {
    const occ = unitAt(units, tile.x, tile.y);
    if (occ && occ.id !== unit.id) best.delete(k);
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && reach.has(k)) {
    const t = reach.get(k);
    path.unshift({ x:t.x, y:t.y });
    k = t.from;
  }
  return path;
}

/** Effective range band; an Archer on high ground reaches one tile farther. */
export function rangeBand(grid, unit, fromX = unit.x, fromY = unit.y) {
  let [lo, hi] = unit.range;
  if (unit.kind === 'archer' && terrainAt(grid, fromX, fromY) === 'high') hi += 1;
  return [lo, hi];
}

export function attackTiles(grid, unit, fromX = unit.x, fromY = unit.y) {
  const [lo, hi] = rangeBand(grid, unit, fromX, fromY);
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const d = manhattan(fromX, fromY, x, y);
    if (d >= lo && d <= hi) tiles.push({ x, y });
  }
  return tiles;
}

export const canStrike = (grid, unit, tx, ty, fromX = unit.x, fromY = unit.y) => {
  const [lo, hi] = rangeBand(grid, unit, fromX, fromY);
  const d = manhattan(fromX, fromY, tx, ty);
  return d >= lo && d <= hi;
};
