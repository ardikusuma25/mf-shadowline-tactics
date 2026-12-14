// Telegraphed enemy intent: at the start of the player phase every foe
// shows an arrow to its target tile, a damage badge and its resolve order.
// The enemy phase resolves these plans exactly as displayed — if the
// target hero steps away, the blow lands on the empty tile and misses.

import { choosePlan } from './enemy-ai.js';
import { foesOf } from './heroes-and-foes.js';

export function planIntents(state) {
  const foes = foesOf(state.units).sort((a, b) => b.speed - a.speed);
  state.intents = foes.map((foe, i) => {
    const plan = choosePlan(state, foe);
    return { unitId:foe.id, order:i + 1, ...plan };
  });
  return state.intents;
}

export const intentOf = (state, unitId) => state.intents.find(i => i.unitId === unitId) || null;

/** A pushed foe's intent shifts with it; a dead foe's intent vanishes. */
export function shiftIntent(state, unitId, dx, dy) {
  const intent = intentOf(state, unitId);
  if (!intent) return;
  intent.tx += dx; intent.ty += dy;
  intent.moveTo = { x:intent.moveTo.x + dx, y:intent.moveTo.y + dy };
  if (intent.aoe) intent.aoe = intent.aoe.map(t => ({ x:t.x + dx, y:t.y + dy }));
}
export function dropIntent(state, unitId) {
  state.intents = state.intents.filter(i => i.unitId !== unitId);
  state.intents.forEach((intent, i) => { intent.order = i + 1; });
}

/** Tiles any foe could strike next phase (danger zone, key D). */
export function dangerTiles(state) {
  const set = new Set();
  for (const intent of state.intents) {
    if (intent.kind === 'move') continue;
    if (intent.aoe) intent.aoe.forEach(t => set.add(t.x + ',' + t.y));
    else set.add(intent.tx + ',' + intent.ty);
  }
  return set;
}
