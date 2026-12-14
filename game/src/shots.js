// Seeded screenshot states (?shot=cover|shadow|campaign|boss). Each one
// arranges a real, playable position through the same startMap/intent
// code the game uses — nothing is composited or faked.

import { makeFoe } from './heroes-and-foes.js';
import { shadowTiles } from './shadow-and-terrain.js';

function place(state, index, x, y, hp) {
  const u = state.units[index];
  u.x = x; u.y = y;
  if (hp !== undefined) u.hp = Math.min(hp, u.maxHp);
  return u;
}
function setFoes(state, list) {
  state.units = [...state.units.filter(u => u.side === 'hero'),
    ...list.map(([kind, x, y, hp]) => {
      const foe = makeFoe(kind, x, y);
      if (hp !== undefined) foe.hp = hp;
      return foe;
    })];
}
function finish(state, helpers, selected, forecastTarget, logLines) {
  state.shadow = shadowTiles(state.grid, state.sunIdx);
  helpers.planIntents(state);
  state.selectedId = selected.id;
  state.cursor = { x:selected.x, y:selected.y };
  state.forecastTargetId = forecastTarget ? forecastTarget.id : null;
  state.log = logLines;
}

export function applyShot(state, name, helpers) {
  if (name === 'campaign') {
    state.campaign = { unlocked:2, stars:[3,2,0,0,0,0], xp:140, level:3,
      bonus:{ hp:2, atk:1 } };
    state.screen = 'campaign';
    return;
  }
  if (name === 'cover') {
    helpers.startMap(0);
    state.round = 2; state.sunIdx = 1; // shadows fall SOUTH
    const warden = place(state, 0, 5, 3, 18);   // standing in forest shadow
    place(state, 1, 4, 5, 14);
    place(state, 2, 2, 4);                       // archer on high ground
    place(state, 3, 3, 6);
    place(state, 4, 4, 2, 15);
    setFoes(state, [
      ['raider', 6, 3, 9],        // forecast target: push east into water
      ['runner', 6, 6],
      ['shieldbearer', 7, 5],
      ['slinger', 9, 3],
      ['hexer', 9, 6],
      ['raider', 8, 1],
    ]);
    finish(state, helpers, warden, state.units[5],
      ['Archer holds the high ground.', 'Warden strikes from shadow +2!', 'Red badges: intent order · damage.']);
    return;
  }
  if (name === 'shadow') {
    helpers.startMap(0);
    state.round = 3; state.sunIdx = 2; // shadows now fall WEST
    state.danger = true;
    place(state, 0, 4, 4, 19);
    place(state, 1, 5, 6);
    const archer = place(state, 2, 2, 3);        // high ground: range 2-4
    place(state, 3, 3, 5, 13);
    place(state, 4, 6, 2, 12);
    setFoes(state, [
      ['raider', 5, 3, 8],
      ['slinger', 6, 4],
      ['runner', 5, 7],
      ['shieldbearer', 7, 6],
      ['hexer', 9, 5],
    ]);
    finish(state, helpers, archer, state.units[5],
      ['The sundial turns — shadows fall WEST.', 'Dashed tiles: next round\'s shadow.', 'Danger zone ON (D).']);
    return;
  }
  if (name === 'boss') {
    helpers.startMap(5);
    state.round = 5; state.sunIdx = 0;
    state.campaign.xp = 210; state.campaign.level = 4;
    const warden = place(state, 0, 8, 4, 16);    // high ground, beside the Tyrant
    place(state, 1, 6, 3, 12);
    place(state, 2, 4, 5);
    place(state, 3, 5, 6, 10);                   // beside the shrine
    place(state, 4, 7, 6, 14);
    setFoes(state, [
      ['tyrant', 9, 4, 7],        // forecast: KILL
      ['shieldbearer', 10, 6],
      ['hexer', 10, 1],
      ['slinger', 10, 7],
      ['raider', 7, 2, 6],
    ]);
    finish(state, helpers, warden, state.units[5],
      ['The Tyrant telegraphs its great cross!', 'Shrine heals 3 at round start.', 'Warden: forecast KILL.']);
    return;
  }
  helpers.startMap(0);
}
