// HUD: objective + round + sundial, turn-order rail, unit card, exact
// forecast panel, action buttons, combat log, and the title / campaign /
// help / level-up / victory screens. Buttons are registered while drawing
// so clicks and rendering can never disagree.

import { LAYOUT, roundRect } from './render-board.js';
import { SUN_DIRS, TERRAIN_INFO, terrainAt, key } from './shadow-and-terrain.js';
import { turnOrder } from './turn-order.js';
import { MAPS } from './maps-and-objectives.js';
import { HERO_DEFS } from './heroes-and-foes.js';
import { rangeBand } from './move-and-range.js';

const INK = '#33302a', PAPER = '#fbf6e7', TEAL = '#0e7c74', CORAL = '#d94f3d', GOLD = '#c99612';

function text(ctx, s, x, y, size = 16, color = INK, bold = false, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = (bold ? 'bold ' : '') + size + 'px Verdana, sans-serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function button(ctx, state, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  ctx.fillStyle = !enabled ? '#cfc6ae' : opts.primary ? TEAL : opts.danger ? CORAL : '#fffdf4';
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = opts.primary || opts.danger ? 'rgba(0,0,0,.25)' : '#8a7a5c';
  ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 9); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 17,
    !enabled ? '#8a8272' : (opts.primary || opts.danger) ? '#fff' : INK, true, 'center');
  if (enabled) state.buttons.push({ id, x, y, w, h });
}

export function drawTopBar(ctx, state) {
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, 1280, 76);
  ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 76); ctx.lineTo(1280, 76); ctx.stroke();
  text(ctx, 'SHADOWLINE', 24, 24, 25, TEAL, true);
  text(ctx, state.mapName, 24, 54, 15, '#6b6250', true);
  // Objective + round, big enough to read at 768px wide
  ctx.fillStyle = '#fdf3d0'; roundRect(ctx, 300, 8, 470, 60, 10); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; roundRect(ctx, 300, 8, 470, 60, 10); ctx.stroke();
  text(ctx, '⚑ ' + state.objectiveText, 316, 27, 19, '#7a5a08', true);
  const sun = SUN_DIRS[state.sunIdx % 4], next = SUN_DIRS[(state.sunIdx + 1) % 4];
  text(ctx, 'Round ' + state.round + '   ☀ shadows fall ' + sun.name + ' ' + sun.arrow +
       '   next ' + next.name + ' ' + next.arrow, 316, 54, 16, INK, true);
  // Turn-order rail
  text(ctx, 'TURN ORDER', 792, 16, 12, '#6b6250', true);
  const order = turnOrder(state);
  order.slice(0, 13).forEach((slot, i) => {
    const cx = 812 + i * 36, cy = 46;
    const hero = slot.unit.side === 'hero';
    ctx.globalAlpha = slot.state === 'done' ? .35 : 1;
    ctx.fillStyle = hero ? TEAL : CORAL;
    ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = state.selectedId === slot.unit.id ? '#f2b705' : 'rgba(0,0,0,.3)';
    ctx.lineWidth = state.selectedId === slot.unit.id ? 4 : 2; ctx.stroke();
    text(ctx, slot.label, cx, cy + 1, 16, '#fff', true, 'center');
    if (slot.order) text(ctx, String(slot.order), cx + 13, cy - 13, 12, '#c0272d', true, 'center');
    ctx.globalAlpha = 1;
  });
}

export function drawPanel(ctx, state, view) {
  const x = LAYOUT.panelX, w = LAYOUT.panelW;
  ctx.fillStyle = PAPER; roundRect(ctx, x, 84, w, 576, 12); ctx.fill();
  ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 2; roundRect(ctx, x, 84, w, 576, 12); ctx.stroke();
  let y = 108;
  const phaseLabel = state.phase === 'player' ? 'YOUR PHASE — move, then strike' :
    state.phase === 'enemy' ? 'ENEMY PHASE — intent resolves' : state.phaseLabel || '';
  text(ctx, phaseLabel, x + 18, y, 18, state.phase === 'enemy' ? CORAL : TEAL, true);
  y += 30;

  const unit = view.panelUnit;
  if (unit) {
    const hero = unit.side === 'hero';
    ctx.fillStyle = hero ? TEAL : CORAL;
    ctx.beginPath(); ctx.arc(x + 40, y + 22, 24, 0, Math.PI * 2); ctx.fill();
    text(ctx, unit.glyph, x + 40, y + 23, 26, '#fff', true, 'center');
    text(ctx, unit.name, x + 76, y + 10, 23, INK, true);
    text(ctx, 'HP ' + unit.hp + '/' + unit.maxHp + '   Move ' + unit.move +
      '   Range ' + rangeBand(state.grid, unit)[0] + '–' + rangeBand(state.grid, unit)[1] + '   Atk ' + unit.atk, x + 76, y + 36, 16, INK, true);
    y += 58;
    const terr = terrainAt(state.grid, unit.x, unit.y);
    const inShadow = state.shadow.has(key(unit.x, unit.y));
    text(ctx, TERRAIN_INFO[terr] + (inShadow ? ' · IN SHADOW ☾' : ''), x + 18, y, 14, '#5a5344');
    y += 24;
    if (hero) {
      text(ctx, 'Skill: ' + unit.skill + (unit.cd > 0 ? '  (cooldown ' + unit.cd + ')' : '  READY'),
        x + 18, y, 16, unit.cd > 0 ? '#8a8272' : TEAL, true);
      y += 22;
      text(ctx, unit.skillText, x + 18, y, 14, '#5a5344');
      y += 26;
    } else {
      text(ctx, unit.blurb, x + 18, y, 14, '#5a5344');
      y += 26;
      const intent = state.intents.find(i => i.unitId === unit.id);
      if (intent) {
        text(ctx, intent.kind === 'move'
          ? 'Intent #' + intent.order + ': advances (no strike)'
          : 'Intent #' + intent.order + ': strikes tile ' +
            String.fromCharCode(65 + intent.tx) + (intent.ty + 1) + ' for ' + intent.dmg + ' dmg',
          x + 18, y, 16, '#c0272d', true);
        y += 26;
      }
    }
  }

  // Exact forecast
  if (view.forecast) {
    const f = view.forecast;
    ctx.fillStyle = '#fdf0ec'; roundRect(ctx, x + 14, y, w - 28, 196, 10); ctx.fill();
    ctx.strokeStyle = CORAL; ctx.lineWidth = 2.5; roundRect(ctx, x + 14, y, w - 28, 196, 10); ctx.stroke();
    let fy = y + 24;
    text(ctx, 'FORECAST — exact, no dice', x + 30, fy, 17, CORAL, true); fy += 28;
    text(ctx, f.attacker.name + '  →  ' + f.defender.name, x + 30, fy, 19, INK, true);
    if (f.kill) text(ctx, 'KILL!', x + w - 34, fy, 24, '#c0272d', true, 'right');
    fy += 27;
    if (f.lines.length === 1) { text(ctx, 'Base ' + f.dmg + ' — no modifiers', x + 30, fy, 15, '#5a5344'); fy += 21; }
    for (const line of f.lines.slice(1)) {
      text(ctx, line.label, x + 30, fy, 15, '#5a5344'); fy += 21;
    }
    text(ctx, 'Damage ' + f.total + '   ' + f.defender.name + ' HP ' +
      f.defender.hp + ' → ' + f.defenderHpAfter, x + 30, fy, 18, INK, true); fy += 25;
    if (f.push) { text(ctx, 'Push: ' + f.push.text, x + 30, fy, 16, '#7a5a08', true); fy += 23; }
    text(ctx, f.counter === null ? 'Counter: none' :
      'Counter: ' + f.counter + ' dmg back', x + 30, fy, 16, INK, true);
    y += 208;
  } else {
    ctx.fillStyle = '#f3ecd9'; roundRect(ctx, x + 14, y, w - 28, 92, 10); ctx.fill();
    text(ctx, 'Strike from shadow +2 · in shadow -2 taken', x + 30, y + 26, 16, '#3f3a96', true);
    text(ctx, 'Red badges = enemy intent: order · exact damage.', x + 30, y + 52, 15, '#5a5344');
    text(ctx, 'Step off the marked tile and the blow misses.', x + 30, y + 74, 15, '#5a5344');
    y += 104;
  }

  // Action buttons
  const sel = view.selected;
  const canAct = state.phase === 'player' && sel && !sel.done;
  button(ctx, state, 'skill', x + 14, y, 200, 46,
    sel ? 'Skill: ' + sel.skill : 'Skill', { enabled: !!(canAct && sel.cd === 0), size:15 });
  button(ctx, state, 'wait', x + 226, y, 96, 46, 'Wait', { enabled: !!canAct });
  button(ctx, state, 'undo', x + 334, y, 100, 46, 'Undo U', { enabled: !!view.canUndo });
  y += 56;
  if (view.forecast && state.phase === 'player') {
    button(ctx, state, 'confirm', x + 14, y, 200, 50, '⚔ STRIKE!', { primary:true, size:19 });
  } else {
    button(ctx, state, 'danger', x + 14, y, 200, 50,
      state.danger ? 'Danger zone: ON' : 'Danger zone D', { size:16 });
  }
  button(ctx, state, 'endturn', x + 226, y, 208, 50, 'END TURN  E ▶',
    { danger:true, size:19, enabled: state.phase === 'player' });
  y += 62;
  // Combat log
  text(ctx, 'BATTLE LOG', x + 18, y, 12, '#6b6250', true); y += 20;
  for (const line of state.log.slice(-3)) {
    text(ctx, '· ' + line, x + 18, y, 14, '#454036'); y += 20;
  }
}

export function drawBottomBar(ctx, state) {
  ctx.fillStyle = PAPER; ctx.fillRect(0, 668, 1280, 52);
  ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 668); ctx.lineTo(1280, 668); ctx.stroke();
  text(ctx, 'Click select / move / strike · Tab next hero · Arrows + Enter · E end turn · U undo · D danger · H help · Esc cancel',
    24, 694, 16, '#5a5344', true);
  text(ctx, 'XP ' + state.campaign.xp + ' · Squad Lv ' + state.campaign.level, 1256, 694, 16, TEAL, true, 'right');
}

export function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(40,36,24,.72)'; ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = PAPER; roundRect(ctx, 240, 70, 800, 580, 16); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; roundRect(ctx, 240, 70, 800, 580, 16); ctx.stroke();
  let y = 116;
  text(ctx, 'HOW TO PLAY — SHADOWLINE', 640, y, 30, TEAL, true, 'center'); y += 48;
  const lines = [
    '☀ The sundial turns each round: shadows fall EAST → SOUTH → WEST → NORTH.',
    '☾ Pillars and forests throw a 2-tile indigo shadow. Dashed = next round.',
    'Strike FROM shadow: +2 damage. Stand IN shadow: -2 damage taken.',
    '',
    '1. Click a teal hero. Blue tiles = move, red tiles = strike range.',
    '2. Click a blue tile to move (U undoes before you act).',
    '3. Click a red foe to see the EXACT forecast — damage, counter,',
    '    push destination, KILL. No hit chance. Click again / Enter to strike.',
    '4. Red badges show enemy intent: resolve order · exact damage, with an',
    '    arrow to the tile they will hit. Move off that tile and they miss!',
    '    Shove a foe and its intent shifts with it. Kill it and it vanishes.',
    '',
    'Terrain: forest cover -2 · high ground +1 · water drowns the pushed ·',
    'shrine heals 3 · seize the golden gate. Keys: Tab, arrows, Enter,',
    'E end turn, U undo, D danger zone, H help, Esc cancel.',
  ];
  for (const line of lines) { text(ctx, line, 292, y, 18, INK); y += 27; }
  button(ctx, state, 'closehelp', 540, 588, 200, 48, 'Close  H', { primary:true });
}

export function drawTitle(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#fdf6df'); grad.addColorStop(1, '#e8dcc0');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  // Sundial art: ring, gnomon, long indigo shadow
  ctx.strokeStyle = '#c9b98a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(640, 300, 190, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(640, 300, 150, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    ctx.beginPath();
    ctx.moveTo(640 + Math.cos(a) * 150, 300 + Math.sin(a) * 150);
    ctx.lineTo(640 + Math.cos(a) * 190, 300 + Math.sin(a) * 190);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(56,52,140,.55)';
  ctx.beginPath();
  ctx.moveTo(640, 300); ctx.lineTo(1010, 430); ctx.lineTo(1010, 500); ctx.lineTo(640, 340);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a7a5c';
  ctx.beginPath(); ctx.moveTo(640, 300); ctx.lineTo(640, 180); ctx.lineTo(700, 300); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2b705';
  ctx.beginPath(); ctx.arc(430, 130, 42, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'SHADOWLINE', 640, 96, 72, TEAL, true, 'center');
  text(ctx, 'S U N D I A L   T A C T I C S', 640, 146, 24, '#7a5a08', true, 'center');
  text(ctx, 'Strike from the sundial shadow. Every enemy blow is telegraphed —', 640, 540, 21, INK, false, 'center');
  text(ctx, 'every forecast exact. Five heroes, six maps, one Tyrant.', 640, 570, 21, INK, false, 'center');
  button(ctx, state, 'campaign', 490, 600, 300, 56, '▶  CAMPAIGN', { primary:true, size:22 });
}

export function drawCampaign(ctx, state) {
  ctx.fillStyle = '#f6f0dd'; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, 'CAMPAIGN — THE SUNDIAL ROAD', 640, 56, 36, TEAL, true, 'center');
  text(ctx, 'Squad Lv ' + state.campaign.level + ' · XP ' + state.campaign.xp +
    ' · bonus +' + state.campaign.bonus.hp + ' HP, +' + state.campaign.bonus.atk + ' Atk',
    640, 94, 18, '#5a5344', true, 'center');
  // Path of six nodes
  const nodes = MAPS.map((m, i) => ({ x:150 + i * 196, y: i % 2 ? 300 : 210, map:m, i }));
  ctx.strokeStyle = '#c9b98a'; ctx.lineWidth = 6; ctx.setLineDash([12, 9]);
  ctx.beginPath();
  nodes.forEach((n, i) => i === 0 ? ctx.moveTo(n.x, n.y) : ctx.lineTo(n.x, n.y));
  ctx.stroke(); ctx.setLineDash([]);
  for (const n of nodes) {
    const stars = state.campaign.stars[n.i] || 0;
    const unlocked = n.i <= state.campaign.unlocked;
    const current = n.i === state.campaign.unlocked && !stars;
    ctx.fillStyle = stars ? GOLD : current ? TEAL : '#cfc6ae';
    ctx.beginPath(); ctx.arc(n.x, n.y, 52, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = current ? '#f2b705' : '#8a7a5c'; ctx.lineWidth = current ? 6 : 3; ctx.stroke();
    text(ctx, unlocked ? String(n.i + 1) : '🔒', n.x, n.y + 2, 36, '#fff', true, 'center');
    text(ctx, n.map.name.split('· ')[1] || n.map.name, n.x, n.y + 82, 17, INK, true, 'center');
    text(ctx, n.map.objectiveText, n.x, n.y + 106, 13, '#6b6250', false, 'center');
    if (stars) text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), n.x, n.y - 72, 26, GOLD, true, 'center');
    if (unlocked) state.buttons.push({ id:'map' + n.i, x:n.x - 70, y:n.y - 60, w:140, h:150 });
  }
  // Squad cards
  HERO_DEFS.forEach((def, i) => {
    const x = 70 + i * 238, y = 470;
    ctx.fillStyle = PAPER; roundRect(ctx, x, y, 218, 150, 12); ctx.fill();
    ctx.strokeStyle = TEAL; ctx.lineWidth = 2.5; roundRect(ctx, x, y, 218, 150, 12); ctx.stroke();
    ctx.fillStyle = TEAL; ctx.beginPath(); ctx.arc(x + 36, y + 38, 24, 0, Math.PI * 2); ctx.fill();
    text(ctx, def.glyph, x + 36, y + 39, 26, '#fff', true, 'center');
    text(ctx, def.name, x + 70, y + 30, 19, INK, true);
    text(ctx, 'Lv ' + state.campaign.level, x + 70, y + 54, 15, TEAL, true);
    text(ctx, 'HP ' + (def.hp + state.campaign.bonus.hp) + ' · Move ' + def.move +
      ' · Atk ' + (def.atk + state.campaign.bonus.atk), x + 16, y + 88, 15, INK, true);
    text(ctx, def.skill, x + 16, y + 114, 15, '#7a5a08', true);
    text(ctx, 'XP ' + state.campaign.xp, x + 16, y + 136, 13, '#6b6250');
  });
  button(ctx, state, 'skirmish', 490, 642, 300, 50, '⚔ Seeded Skirmish', { size:18 });
}

export function drawEndOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(40,36,24,.62)'; ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = PAPER; roundRect(ctx, 340, 180, 600, 340, 18); ctx.fill();
  ctx.strokeStyle = state.result === 'win' ? GOLD : CORAL; ctx.lineWidth = 4;
  roundRect(ctx, 340, 180, 600, 340, 18); ctx.stroke();
  text(ctx, state.result === 'win' ? '★ VICTORY ★' : 'DEFEAT', 640, 248, 48,
    state.result === 'win' ? '#7a5a08' : CORAL, true, 'center');
  if (state.result === 'win' && state.earnedStars) {
    text(ctx, '★'.repeat(state.earnedStars) + '☆'.repeat(3 - state.earnedStars),
      640, 306, 44, GOLD, true, 'center');
  }
  text(ctx, state.resultText || '', 640, 356, 19, INK, false, 'center');
  text(ctx, 'Rounds: ' + state.round + ' · Heroes standing: ' +
    state.units.filter(u => u.alive && u.side === 'hero').length + '/5 · XP ' + state.campaign.xp,
    640, 392, 17, '#5a5344', true, 'center');
  if (state.pendingLevelUp) {
    text(ctx, 'LEVEL UP! Choose a blessing:', 640, 434, 19, TEAL, true, 'center');
    button(ctx, state, 'levelhp', 380, 458, 250, 48, '+2 HP to all heroes', { primary:true, size:16 });
    button(ctx, state, 'levelatk', 650, 458, 250, 48, '+1 Atk to all heroes', { primary:true, size:16 });
  } else {
    button(ctx, state, 'tocampaign', 490, 448, 300, 52, 'Campaign Map ▶', { primary:true, size:19 });
  }
}
