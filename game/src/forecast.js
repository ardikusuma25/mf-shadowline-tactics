// Exact combat forecast. No hit chance anywhere: the number shown is the
// number dealt. Forecast, enemy intent badges and the resolver all call
// damageBreakdown(), so the telegraph can never lie.

import { terrainAt, key } from './shadow-and-terrain.js';
import { unitAt } from './heroes-and-foes.js';
import { canStrike } from './move-and-range.js';

/** Damage one unit deals to another, with every modifier named. */
export function damageBreakdown(state, attacker, defender, bonus = 0) {
  const lines = [{ label: attacker.name + ' base', value: attacker.atk }];
  let dmg = attacker.atk + bonus;
  if (bonus) lines.push({ label:'Skill bonus', value:bonus });
  if (state.shadow.has(key(attacker.x, attacker.y))) {
    dmg += 2; lines.push({ label:'Shadow +2 (striking from shadow)', value:2 });
  }
  if (terrainAt(state.grid, attacker.x, attacker.y) === 'high') {
    dmg += 1; lines.push({ label:'High ground +1', value:1 });
  }
  if (terrainAt(state.grid, defender.x, defender.y) === 'forest') {
    dmg -= 2; lines.push({ label:'Forest cover -2', value:-2 });
  }
  if (state.shadow.has(key(defender.x, defender.y))) {
    dmg -= 2; lines.push({ label:'Concealed -2 (defender in shadow)', value:-2 });
  }
  const guard = state.units.find(u => u.alive && u.cover && u.side === defender.side &&
    u.id !== defender.id && Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1);
  if (guard) { dmg -= 2; lines.push({ label:'Shieldbearer cover -2', value:-2 }); }
  return { dmg: Math.max(1, dmg), lines };
}

/** Where a push sends the defender, and what happens there. */
export function pushOutcome(state, attacker, defender) {
  if (defender.pushResist) return { kind:'resist', text:'push resisted (Brute)' };
  const dx = Math.sign(defender.x - attacker.x), dy = Math.sign(defender.y - attacker.y);
  const nx = defender.x + dx, ny = defender.y + dy;
  const t = terrainAt(state.grid, nx, ny);
  if (t === 'water') return { kind:'drown', x:nx, y:ny, text:'push into water — drowns!' };
  if (t === 'pillar') return { kind:'slam', x:defender.x, y:defender.y, text:'slam into pillar +1' };
  const occ = unitAt(state.units, nx, ny);
  if (occ) return { kind:'slam', x:defender.x, y:defender.y, text:'slam into ' + occ.name + ' +1' };
  return { kind:'move', x:nx, y:ny, text:'push to ' + String.fromCharCode(65 + nx) + (ny + 1) };
}

/** Full forecast panel data for attacker -> defender. */
export function forecast(state, attacker, defender, opts = {}) {
  const bonus = opts.bonus || 0;
  const { dmg, lines } = damageBreakdown(state, attacker, defender, bonus);
  const pushes = attacker.kind === 'warden' || opts.push;
  const push = pushes ? pushOutcome(state, attacker, defender) : null;
  const slam = push && push.kind === 'slam' ? 1 : 0;
  const total = dmg + slam;
  const drowns = !!(push && push.kind === 'drown');
  const kill = drowns || total >= defender.hp;
  let counter = null;
  if (!kill && canStrike(state.grid, defender, attacker.x, attacker.y)) {
    const back = damageBreakdown(state, defender, attacker);
    counter = Math.max(1, back.dmg - 2);
  }
  return { attacker, defender, dmg, lines, push, slam, total, drowns, kill, counter,
           defenderHpAfter: drowns ? 0 : Math.max(0, defender.hp - total) };
}
