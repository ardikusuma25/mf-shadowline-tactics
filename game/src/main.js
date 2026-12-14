// SHADOWLINE — Sundial Tactics. Turn-based tactics on a turning sundial:
// shadows rotate every round, enemy intent is telegraphed exactly, and
// every forecast is the real number. No dice, no assets, no network.

import { MAPS, terrainGrid, findTerrain } from './maps-and-objectives.js';
import { HERO_DEFS, makeHero, makeFoe, unitAt, heroesOf, foesOf } from './heroes-and-foes.js';
import { shadowTiles, terrainAt, key } from './shadow-and-terrain.js';
import { reachable, attackTiles, canStrike, manhattan } from './move-and-range.js';
import { forecast } from './forecast.js';
import { planIntents, shiftIntent, dropIntent } from './enemy-intent.js';
import { crossTiles } from './enemy-ai.js';
import { drawBoard, LAYOUT } from './render-board.js';
import { drawUnits } from './render-units.js';
import { drawTopBar, drawPanel, drawBottomBar, drawHelp, drawTitle, drawCampaign, drawEndOverlay } from './hud-and-panels.js';
import { ensureAudio, sfx } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = {
  screen:'title', phase:'player', phaseLabel:'', mapIdx:0, mapName:'', objectiveText:'',
  grid:[], units:[], intents:[], shadow:new Set(), objectiveTiles:[],
  round:1, sunIdx:0, selectedId:null, cursor:{ x:0, y:0 }, hover:null,
  mode:'normal', forecastTargetId:null, skillForecast:null, danger:false, help:false,
  log:[], floaters:[], particles:[], buttons:[], result:null, resultText:'',
  earnedStars:0, pendingLevelUp:false, waveSpawned:false, skirmish:false,
  undoStack:null, busy:false,
  campaign:{ unlocked:0, stars:[0,0,0,0,0,0], xp:0, level:1, bonus:{ hp:0, atk:0 } },
};
try {
  const saved = JSON.parse(localStorage.getItem('shadowline-campaign') || 'null');
  if (saved && saved.stars) state.campaign = saved;
} catch { /* fresh campaign */ }
const saveCampaign = () => { try { localStorage.setItem('shadowline-campaign', JSON.stringify(state.campaign)); } catch {} };

const selected = () => state.units.find(u => u.id === state.selectedId && u.alive) || null;
const log = s => { state.log.push(s); if (state.log.length > 30) state.log.shift(); };
function floater(x, y, text, color = '#d93a2b') { state.floaters.push({ x, y, text, color, life:1 }); }
function sparks(x, y, color = '#f2b705') {
  for (let i = 0; i < 8; i++) state.particles.push({
    x, y, color, life:1, vx:Math.cos(i * .8), vy:Math.sin(i * .8) });
}

export function startMap(idx, opts = {}) {
  const map = MAPS[idx];
  state.mapIdx = idx;
  state.mapName = opts.name || map.name;
  state.objectiveText = opts.objectiveText || map.objectiveText;
  state.grid = terrainGrid(map);
  state.objectiveTiles = [...findTerrain(state.grid, 'shrine'), ...findTerrain(state.grid, 'gate')];
  state.units = [
    ...map.heroes.map(([x, y], i) => makeHero(HERO_DEFS[i], x, y, state.campaign.bonus)),
    ...(opts.foes || map.foes).map(([kind, x, y]) => makeFoe(kind, x, y)),
  ];
  state.round = 1; state.sunIdx = 0;
  state.shadow = shadowTiles(state.grid, 0);
  state.phase = 'player'; state.result = null; state.earnedStars = 0;
  state.pendingLevelUp = false; state.waveSpawned = false;
  state.skirmish = !!opts.skirmish;
  state.danger = false; state.mode = 'normal'; state.forecastTargetId = null;
  state.undoStack = null; state.busy = false;
  state.log = ['Shadows fall EAST. Strike from shadow +2!'];
  planIntents(state);
  const first = heroesOf(state.units)[0];
  state.selectedId = first ? first.id : null;
  state.cursor = first ? { x:first.x, y:first.y } : { x:0, y:0 };
  state.screen = 'battle';
}

function startSkirmish(seed = 7) {
  let s = seed >>> 0;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const kinds = ['raider','brute','slinger','hexer','runner','shieldbearer'];
  const foes = [];
  const used = new Set();
  while (foes.length < 6) {
    const x = 7 + Math.floor(rand() * 5), y = Math.floor(rand() * 9);
    if (used.has(key(x, y)) || terrainAt(terrainGrid(MAPS[0]), x, y) === 'water' ||
        terrainAt(terrainGrid(MAPS[0]), x, y) === 'pillar') continue;
    used.add(key(x, y));
    foes.push([kinds[Math.floor(rand() * kinds.length)], x, y]);
  }
  startMap(0, { skirmish:true, foes, name:'Skirmish · seed ' + seed,
    objectiveText:'Skirmish — rout all foes (seed ' + seed + ')' });
}

function currentForecast() {
  const sel = selected();
  if (!sel || state.phase !== 'player') return null;
  if (state.mode === 'skill' && state.skillForecast) return state.skillForecast;
  const target = state.units.find(u => u.id === state.forecastTargetId && u.alive);
  if (target && canStrike(state.grid, sel, target.x, target.y)) return forecast(state, sel, target);
  return null;
}
function viewModel() {
  const sel = selected();
  const showTiles = state.screen === 'battle' && state.phase === 'player' && sel && !sel.done;
  let moveTiles = null, atkTiles = null, skillTiles = null;
  if (showTiles && state.mode === 'normal') {
    if (!sel.moved) moveTiles = reachable(state.grid, state.units, sel);
    // Full red strike range; tiles holding a foe render stronger.
    atkTiles = attackTiles(state.grid, sel);
  }
  if (showTiles && state.mode === 'skill') skillTiles = skillTargetTiles(sel);
  const hoverUnit = state.hover ? unitAt(state.units, state.hover.x, state.hover.y) : null;
  return { selected:sel, selectedId:state.selectedId, moveTiles, attackTiles:atkTiles,
    skillTiles, cursor:state.cursor, forecast:currentForecast(),
    panelUnit: hoverUnit || sel, canUndo: !!(state.undoStack && sel && !sel.done) };
}
function skillTargetTiles(sel) {
  const tiles = [];
  for (let y = 0; y < 9; y++) for (let x = 0; x < 12; x++) {
    const d = manhattan(sel.x, sel.y, x, y);
    const u = unitAt(state.units, x, y);
    if (sel.kind === 'warden' && u && u.side === 'foe' && d === 1) tiles.push({ x, y });
    if (sel.kind === 'lancer' && u && u.side === 'foe' && d >= 1 && d <= 2) tiles.push({ x, y });
    if (sel.kind === 'archer' && d >= 2 && d <= 4) tiles.push({ x, y });
    if (sel.kind === 'alchemist' && u && u.side === 'hero' && d <= 2) tiles.push({ x, y });
    if (sel.kind === 'skirmisher' && u && u.id !== sel.id && d <= 3) tiles.push({ x, y });
  }
  return tiles;
}

function damageUnit(unit, dmg, source) {
  unit.hp -= dmg;
  unit.flash = 1;
  floater(unit.x, unit.y, '-' + dmg, unit.side === 'hero' ? '#d93a2b' : '#0e7c74');
  sparks(unit.x, unit.y, unit.side === 'hero' ? '#ff8a70' : '#3ec6b8');
  if (unit.hp <= 0 && unit.alive) killUnit(unit, source);
}
function killUnit(unit, source) {
  unit.alive = false; unit.hp = 0;
  floater(unit.x, unit.y, 'KO!', '#7a5a08');
  log(unit.name + ' is down!');
  sfx.kill();
  if (unit.side === 'foe') {
    dropIntent(state, unit.id);
    state.campaign.xp += unit.boss ? 40 : 10;
    if (unit.boss) endBattle(true, 'The Sundial Tyrant falls — the shadow is yours.');
  }
  checkEnd();
}
function checkEnd() {
  if (state.result) return;
  if (!heroesOf(state.units).length) return endBattle(false, 'The squad has fallen.');
  const map = MAPS[state.mapIdx];
  if ((state.skirmish || map.objective === 'rout') && !foesOf(state.units).length &&
      !(map.wave2 && !state.waveSpawned)) {
    endBattle(true, 'All foes routed in round ' + state.round + '.');
  }
}
function endBattle(win, text) {
  if (state.result) return;
  state.result = win ? 'win' : 'lose';
  state.resultText = text;
  state.phase = 'over';
  if (win) {
    sfx.win();
    const alive = heroesOf(state.units).length;
    state.earnedStars = 1 + (alive >= 4 ? 1 : 0) + (state.round <= MAPS[state.mapIdx].par ? 1 : 0);
    if (!state.skirmish) {
      state.campaign.stars[state.mapIdx] =
        Math.max(state.campaign.stars[state.mapIdx], state.earnedStars);
      state.campaign.unlocked = Math.min(5, Math.max(state.campaign.unlocked, state.mapIdx + 1));
      state.campaign.xp += 30;
    }
    const need = state.campaign.level * 60;
    if (state.campaign.xp >= need) state.pendingLevelUp = true;
    saveCampaign();
  } else sfx.lose();
}

function finishHero(hero) {
  hero.done = true;
  state.mode = 'normal'; state.forecastTargetId = null; state.skillForecast = null;
  state.undoStack = null;
  const next = heroesOf(state.units).find(u => !u.done);
  if (next) { state.selectedId = next.id; state.cursor = { x:next.x, y:next.y }; }
  checkEnd();
}

function doAttack(hero, foe, opts = {}) {
  const f = forecast(state, hero, foe, opts);
  hero.lunge = 1;
  hero.lungeDx = Math.sign(foe.x - hero.x); hero.lungeDy = Math.sign(foe.y - hero.y);
  if (hero.kind === 'archer' || hero.kind === 'alchemist') sfx.bow(); else sfx.sword();
  log(hero.name + ' hits ' + foe.name + ' for ' + f.total + (f.drowns ? ' — drowned!' : ''));
  damageUnit(foe, f.dmg, hero);
  if (foe.alive && f.push) {
    if (f.push.kind === 'drown') {
      foe.x = f.push.x; foe.y = f.push.y; sfx.splash();
      killUnit(foe, hero);
    } else if (f.push.kind === 'slam') {
      damageUnit(foe, 1, hero);
      log('Slam! +1');
    } else if (f.push.kind === 'move') {
      const dx = f.push.x - foe.x, dy = f.push.y - foe.y;
      foe.x = f.push.x; foe.y = f.push.y;
      shiftIntent(state, foe.id, dx, dy);
      log(foe.name + ' shoved — its intent shifts!');
    }
  }
  // Alchemist splash: neighbours of the target take 2.
  if (hero.kind === 'alchemist' && !opts.skill) {
    for (const other of foesOf(state.units)) {
      if (other.id !== foe.id && manhattan(other.x, other.y, foe.x, foe.y) === 1) {
        damageUnit(other, 2, hero);
        log('Splash catches ' + other.name + ' for 2');
      }
    }
  }
  if (foe.alive && f.counter !== null && hero.alive) {
    log(foe.name + ' counters for ' + f.counter);
    damageUnit(hero, f.counter, foe);
  }
  // Tyrant calls raiders at half HP, once.
  const tyrant = foesOf(state.units).find(u => u.boss);
  if (tyrant && !tyrant.summoned && tyrant.hp <= tyrant.maxHp / 2) {
    tyrant.summoned = true;
    for (const [x, y] of [[tyrant.x - 1, tyrant.y - 2], [tyrant.x - 1, tyrant.y + 2]]) {
      if (!unitAt(state.units, x, y) && terrainAt(state.grid, x, y) !== 'water') {
        state.units.push(makeFoe('raider', x, y));
      }
    }
    log('The Tyrant calls raiders!');
    planIntents(state);
  }
  finishHero(hero);
}

function doSkill(hero, tx, ty) {
  const target = unitAt(state.units, tx, ty);
  hero.cd = hero.skillCd;
  if (hero.kind === 'warden' && target) return doAttack(hero, target, { bonus:2, push:true, skill:true });
  if (hero.kind === 'lancer' && target) {
    const dx = Math.sign(target.x - hero.x), dy = Math.sign(target.y - hero.y);
    const behind = unitAt(state.units, target.x + dx, target.y + dy);
    const f = forecast(state, hero, target);
    hero.lunge = 1; hero.lungeDx = dx; hero.lungeDy = dy; sfx.sword();
    log('Piercing Line hits ' + target.name + ' for ' + f.dmg);
    damageUnit(target, f.dmg, hero);
    if (behind && behind.side === 'foe' && behind.alive) {
      damageUnit(behind, f.dmg, hero);
      log('…and pierces ' + behind.name + '!');
    }
    return finishHero(hero);
  }
  if (hero.kind === 'archer') {
    sfx.bow();
    log('Arrow Rain falls!');
    for (const t of crossTiles(tx, ty)) {
      const u = unitAt(state.units, t.x, t.y);
      if (u && u.side === 'foe') damageUnit(u, 4, hero);
      sparks(t.x, t.y, '#e8a13a');
    }
    return finishHero(hero);
  }
  if (hero.kind === 'alchemist' && target && target.side === 'hero') {
    const healed = Math.min(6, target.maxHp - target.hp);
    target.hp += healed;
    floater(target.x, target.y, '+' + healed, '#57b24a');
    sfx.heal();
    log(hero.name + ' mends ' + target.name + ' +' + healed);
    return finishHero(hero);
  }
  if (hero.kind === 'skirmisher' && target) {
    const hx = hero.x, hy = hero.y;
    hero.x = target.x; hero.y = target.y;
    target.x = hx; target.y = hy;
    if (target.side === 'foe') shiftIntent(state, target.id, hx - hero.x, hy - hero.y);
    sfx.step();
    log(hero.name + ' swaps with ' + target.name + '!');
    return finishHero(hero);
  }
  hero.cd = 0; // invalid target: no cooldown spent
}

function moveHero(hero, tx, ty) {
  state.undoStack = { unitId:hero.id, x:hero.x, y:hero.y };
  hero.x = tx; hero.y = ty; hero.moved = true;
  sfx.step();
  log(hero.name + ' moves to ' + String.fromCharCode(65 + tx) + (ty + 1));
  if (terrainAt(state.grid, tx, ty) === 'gate' && MAPS[state.mapIdx].objective === 'seize') {
    endBattle(true, hero.name + ' seizes the golden gate!');
  }
}

function endTurn() {
  if (state.phase !== 'player' || state.result || state.busy) return;
  state.phase = 'enemy';
  state.busy = true;
  state.forecastTargetId = null; state.mode = 'normal';
  sfx.gong();
  log('Enemy phase — intent resolves in order.');
  const queue = [...state.intents].sort((a, b) => a.order - b.order);
  let i = 0;
  const step = () => {
    if (state.result) { state.busy = false; return; }
    if (i >= queue.length) return newRound();
    const intent = queue[i++];
    const foe = state.units.find(u => u.id === intent.unitId);
    if (!foe || !foe.alive) return step();
    // Move to the telegraphed standing tile (if still free).
    if (!unitAt(state.units, intent.moveTo.x, intent.moveTo.y) ||
        (foe.x === intent.moveTo.x && foe.y === intent.moveTo.y)) {
      foe.x = intent.moveTo.x; foe.y = intent.moveTo.y;
    }
    if (intent.kind === 'move') { log(foe.name + ' advances.'); return setTimeout(step, 260); }
    foe.lunge = 1;
    foe.lungeDx = Math.sign(intent.tx - foe.x); foe.lungeDy = Math.sign(intent.ty - foe.y);
    if (intent.aoe) {
      sfx.bow();
      let hit = 0;
      for (const t of intent.aoe) {
        const u = unitAt(state.units, t.x, t.y);
        sparks(t.x, t.y, '#c02878');
        if (u && u.side === 'hero') { damageUnit(u, intent.dmg, foe); hit++; }
      }
      log(foe.name + ' hexfire #' + intent.order + (hit ? ' hits ' + hit + ' hero(es)' : ' — misses!'));
    } else {
      const victim = unitAt(state.units, intent.tx, intent.ty);
      if (victim && victim.side === 'hero') {
        sfx.sword();
        log(foe.name + ' strikes #' + intent.order + ' for ' + intent.dmg + ' (as telegraphed)');
        damageUnit(victim, intent.dmg, foe);
      } else {
        log(foe.name + ' strikes #' + intent.order + ' — empty tile, MISS!');
        floater(intent.tx, intent.ty, 'MISS', '#6b6250');
      }
    }
    checkEnd();
    setTimeout(step, 420);
  };
  setTimeout(step, 350);
}

function newRound() {
  state.busy = false;
  if (state.result) return;
  const map = MAPS[state.mapIdx];
  if (map.objective === 'defend' && state.round >= map.defendRounds) {
    return endBattle(true, 'The shrine stands — defended for ' + map.defendRounds + ' rounds!');
  }
  if (map.wave2 && !state.waveSpawned && foesOf(state.units).length <= 2) {
    state.waveSpawned = true;
    for (const [kind, x, y] of map.wave2) {
      if (!unitAt(state.units, x, y)) state.units.push(makeFoe(kind, x, y));
    }
    log('Second wave arrives from the east!');
  }
  state.round++;
  state.sunIdx = (state.sunIdx + 1) % 4;
  state.shadow = shadowTiles(state.grid, state.sunIdx);
  for (const u of state.units) {
    if (!u.alive) continue;
    u.done = false; u.moved = false;
    if (u.cd > 0) u.cd--;
    if (terrainAt(state.grid, u.x, u.y) === 'shrine' && u.hp < u.maxHp) {
      const healed = Math.min(3, u.maxHp - u.hp);
      u.hp += healed;
      floater(u.x, u.y, '+' + healed, '#57b24a');
      log(u.name + ' rests at the shrine +' + healed);
    }
  }
  state.phase = 'player';
  planIntents(state);
  const first = heroesOf(state.units).find(u => !u.done);
  if (first) { state.selectedId = first.id; state.cursor = { x:first.x, y:first.y }; }
  sfx.gong();
  log('Round ' + state.round + ' — shadows turn!');
  checkEnd();
}

// ---- input ---------------------------------------------------------------
function tileFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * 1280 / rect.width;
  const py = (e.clientY - rect.top) * 720 / rect.height;
  return { px, py,
    tx: Math.floor((px - LAYOUT.boardX) / LAYOUT.tile),
    ty: Math.floor((py - LAYOUT.boardY) / LAYOUT.tile) };
}
function pressButton(id) {
  ensureAudio();
  if (id === 'campaign') { state.screen = 'campaign'; sfx.select(); }
  else if (id === 'skirmish') startSkirmish(7);
  else if (id.startsWith('map')) startMap(Number(id.slice(3)));
  else if (id === 'closehelp') state.help = false;
  else if (id === 'tocampaign') { state.screen = 'campaign'; state.result = null; }
  else if (id === 'levelhp' || id === 'levelatk') {
    if (id === 'levelhp') state.campaign.bonus.hp += 2; else state.campaign.bonus.atk += 1;
    state.campaign.level++;
    state.pendingLevelUp = false;
    saveCampaign();
    log('Squad level ' + state.campaign.level + '!');
  }
  else if (id === 'endturn') endTurn();
  else if (id === 'danger') state.danger = !state.danger;
  else if (id === 'undo') undoMove();
  else if (id === 'wait') { const sel = selected(); if (sel) { log(sel.name + ' waits.'); finishHero(sel); } }
  else if (id === 'skill') {
    const sel = selected();
    if (sel && sel.cd === 0) { state.mode = state.mode === 'skill' ? 'normal' : 'skill'; sfx.select(); }
  }
  else if (id === 'confirm') {
    const f = currentForecast();
    if (f) doAttack(f.attacker, f.defender,
      state.mode === 'skill' ? { bonus:2, push:true, skill:true } : {});
  }
}
function undoMove() {
  const sel = selected();
  if (!state.undoStack || !sel || sel.done) return;
  sel.x = state.undoStack.x; sel.y = state.undoStack.y;
  sel.moved = false; state.undoStack = null;
  state.forecastTargetId = null;
  log(sel.name + ' steps back (undo).');
  sfx.step();
}
function clickTile(tx, ty) {
  if (state.screen !== 'battle' || state.phase !== 'player' || state.result || state.help) return;
  if (tx < 0 || ty < 0 || tx > 11 || ty > 8) return;
  state.cursor = { x:tx, y:ty };
  const clicked = unitAt(state.units, tx, ty);
  const sel = selected();
  if (state.mode === 'skill' && sel && !sel.done) {
    const valid = skillTargetTiles(sel).some(t => t.x === tx && t.y === ty);
    if (valid) {
      if (sel.kind === 'warden' && clicked) {
        if (state.skillForecast && state.skillForecast.defender.id === clicked.id) {
          state.skillForecast = null;
          return doAttack(sel, clicked, { bonus:2, push:true, skill:true });
        }
        state.skillForecast = forecast(state, sel, clicked, { bonus:2, push:true });
        return;
      }
      return doSkill(sel, tx, ty);
    }
    state.mode = 'normal'; state.skillForecast = null;
    return;
  }
  if (clicked && clicked.side === 'hero' && !clicked.done) {
    state.selectedId = clicked.id;
    state.forecastTargetId = null;
    sfx.select();
    return;
  }
  if (!sel || sel.done) return;
  if (clicked && clicked.side === 'foe' && canStrike(state.grid, sel, tx, ty)) {
    if (state.forecastTargetId === clicked.id) {
      state.forecastTargetId = null;
      return doAttack(sel, clicked);
    }
    state.forecastTargetId = clicked.id;
    sfx.select();
    return;
  }
  if (!sel.moved) {
    const reach = reachable(state.grid, state.units, sel);
    if (reach.has(key(tx, ty)) && !(tx === sel.x && ty === sel.y)) {
      state.forecastTargetId = null;
      return moveHero(sel, tx, ty);
    }
  }
  state.forecastTargetId = null;
}
canvas.addEventListener('click', e => {
  ensureAudio();
  const { px, py, tx, ty } = tileFromEvent(e);
  const btn = [...state.buttons].reverse()
    .find(b => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
  if (btn) return pressButton(btn.id);
  clickTile(tx, ty);
});
canvas.addEventListener('mousemove', e => {
  const { tx, ty } = tileFromEvent(e);
  state.hover = (tx >= 0 && ty >= 0 && tx <= 11 && ty <= 8) ? { x:tx, y:ty } : null;
  // Hovering a foe in range previews its forecast.
  const sel = selected();
  if (state.screen === 'battle' && state.phase === 'player' && sel && !sel.done &&
      state.mode === 'normal' && state.hover) {
    const u = unitAt(state.units, tx, ty);
    if (u && u.side === 'foe' && canStrike(state.grid, sel, tx, ty)) {
      state.forecastTargetId = u.id;
    }
  }
});
window.addEventListener('keydown', e => {
  ensureAudio();
  const k = e.key.toLowerCase();
  if (k === 'h') { state.help = !state.help; return; }
  if (state.help) { if (k === 'escape') state.help = false; return; }
  if (state.screen === 'title' && (k === 'enter' || k === ' ')) return pressButton('campaign');
  if (state.screen !== 'battle') return;
  if (k === 'tab') {
    e.preventDefault();
    const ready = heroesOf(state.units).filter(u => !u.done);
    if (ready.length) {
      const i = ready.findIndex(u => u.id === state.selectedId);
      const next = ready[(i + 1) % ready.length];
      state.selectedId = next.id;
      state.cursor = { x:next.x, y:next.y };
      state.forecastTargetId = null; state.mode = 'normal';
      sfx.select();
    }
  }
  else if (k.startsWith('arrow')) {
    e.preventDefault();
    const d = { arrowleft:[-1,0], arrowright:[1,0], arrowup:[0,-1], arrowdown:[0,1] }[k];
    state.cursor = { x:Math.max(0, Math.min(11, state.cursor.x + d[0])),
                     y:Math.max(0, Math.min(8, state.cursor.y + d[1])) };
    state.hover = state.cursor;
  }
  else if (k === 'enter' || k === ' ') {
    e.preventDefault();
    const f = currentForecast();
    const atCursor = unitAt(state.units, state.cursor.x, state.cursor.y);
    if (f && atCursor && atCursor.id === f.defender.id) pressButton('confirm');
    else clickTile(state.cursor.x, state.cursor.y);
  }
  else if (k === 'e') endTurn();
  else if (k === 'u') undoMove();
  else if (k === 'd') state.danger = !state.danger;
  else if (k === 'escape') {
    state.mode = 'normal'; state.forecastTargetId = null; state.skillForecast = null;
  }
});

// ---- render loop -----------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last) / 1000;
  last = now;
  for (const u of state.units) {
    if (u.lunge > 0) u.lunge = Math.max(0, u.lunge - dt * 3.2);
    if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 4);
  }
  state.floaters = state.floaters.filter(f => (f.life -= dt * .8) > 0);
  state.particles = state.particles.filter(p => (p.life -= dt * 2.2) > 0);
  state.buttons = [];
  ctx.fillStyle = '#f6f0dd';
  ctx.fillRect(0, 0, 1280, 720);
  if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'campaign') drawCampaign(ctx, state);
  else {
    const view = viewModel();
    drawTopBar(ctx, state);
    drawBoard(ctx, state, view);
    drawUnits(ctx, state, view, now);
    drawPanel(ctx, state, view);
    drawBottomBar(ctx, state);
    if (state.result) drawEndOverlay(ctx, state);
  }
  if (state.help) drawHelp(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Seeded screenshot states (?shot=cover|shadow|campaign|boss) and a test hook.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(state, shot, { startMap, planIntents, forecast });
window.__shadowline = { state, startMap, startSkirmish, clickTile, endTurn, pressButton,
  selected, currentForecast };
