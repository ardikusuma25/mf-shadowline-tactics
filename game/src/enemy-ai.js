// Enemy planning: Dijkstra reach, then value the best strike —
// kill > damage > objective. The plan becomes a telegraphed intent.

import { reachable, manhattan, canStrike } from './move-and-range.js';
import { damageBreakdown } from './forecast.js';
import { heroesOf } from './heroes-and-foes.js';
import { terrainAt } from './shadow-and-terrain.js';

/** Cross-shaped AoE tiles around a centre (hexer / tyrant). */
export const crossTiles = (cx, cy, big = false) => {
  const tiles = [{ x:cx, y:cy }, { x:cx+1, y:cy }, { x:cx-1, y:cy }, { x:cx, y:cy+1 }, { x:cx, y:cy-1 }];
  if (big) tiles.push({ x:cx+2, y:cy }, { x:cx-2, y:cy }, { x:cx, y:cy+2 }, { x:cx, y:cy-2 });
  return tiles.filter(t => t.x >= 0 && t.y >= 0 && t.x < 12 && t.y < 9);
};

/**
 * Choose one foe's plan: where it will stand (moveTo), which tile it will
 * strike (tx,ty), exact damage, and for AoE foes the telegraphed cross.
 */
export function choosePlan(state, foe) {
  const reach = reachable(state.grid, state.units, foe);
  const heroes = heroesOf(state.units);
  const objective = state.objectiveTiles[0] || null;
  let best = null;

  const consider = plan => { if (!best || plan.score > best.score) best = plan; };

  for (const tile of reach.values()) {
    const ghost = { ...foe, x:tile.x, y:tile.y };
    if (foe.aoe) {
      // Centre the cross where it catches the most heroes.
      for (const hero of heroes) {
        if (!canStrike(state.grid, ghost, hero.x, hero.y, tile.x, tile.y)) continue;
        const cross = crossTiles(hero.x, hero.y, foe.boss);
        const caught = heroes.filter(h => cross.some(t => t.x === h.x && t.y === h.y));
        const dmg = Math.max(1, foe.atk - (state.shadow.has(hero.x + ',' + hero.y) ? 2 : 0));
        const kills = caught.filter(h => dmg >= h.hp).length;
        consider({ moveTo:{ x:tile.x, y:tile.y }, tx:hero.x, ty:hero.y, dmg,
          aoe:cross, kind:'aoe', score: kills * 100 + caught.length * 30 + dmg });
      }
      continue;
    }
    for (const hero of heroes) {
      if (!canStrike(state.grid, ghost, hero.x, hero.y, tile.x, tile.y)) continue;
      const saved = { x:foe.x, y:foe.y };
      foe.x = tile.x; foe.y = tile.y;
      const { dmg } = damageBreakdown(state, foe, hero);
      foe.x = saved.x; foe.y = saved.y;
      const kill = dmg >= hero.hp;
      consider({ moveTo:{ x:tile.x, y:tile.y }, tx:hero.x, ty:hero.y, dmg,
        kind:'strike', score: (kill ? 100 : 0) + dmg * 10 - hero.hp });
    }
    // No strike from here: value closing on the nearest hero / objective.
    const targets = objective ? [...heroes, objective] : heroes;
    const dist = Math.min(...targets.map(t => manhattan(tile.x, tile.y, t.x, t.y)));
    const onObjective = objective && tile.x === objective.x && tile.y === objective.y;
    consider({ moveTo:{ x:tile.x, y:tile.y }, tx:tile.x, ty:tile.y, dmg:0,
      kind:'move', score: -dist * 2 + (onObjective ? 25 : 0) });
  }
  if (!best) best = { moveTo:{ x:foe.x, y:foe.y }, tx:foe.x, ty:foe.y, dmg:0, kind:'move', score:0 };
  // Prefer striking from shadow / high ground when scores tie-ish.
  if (terrainAt(state.grid, best.moveTo.x, best.moveTo.y) === 'high') best.score += 1;
  return best;
}
