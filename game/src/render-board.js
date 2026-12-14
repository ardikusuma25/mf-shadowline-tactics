// Board rendering: porcelain tiles, terrain, indigo sundial shadow,
// blue move tiles, red attack tiles, danger zone, telegraphed intent
// arrows with numbered damage badges, and AoE crosses.

import { MAP_W, MAP_H } from './maps-and-objectives.js';
import { key, shadowTiles } from './shadow-and-terrain.js';
import { dangerTiles } from './enemy-intent.js';

export const LAYOUT = { boardX:24, boardY:84, tile:64, panelX:808, panelW:448 };
export const tilePx = (x, y) => ({
  px: LAYOUT.boardX + x * LAYOUT.tile, py: LAYOUT.boardY + y * LAYOUT.tile });
export const tileCenter = (x, y) => {
  const { px, py } = tilePx(x, y);
  return { cx: px + LAYOUT.tile / 2, cy: py + LAYOUT.tile / 2 };
};

const TILE_COLORS = {
  plain:['#f7f1de','#f1e8d2'], forest:'#cfe3c0', high:'#ecd9a8',
  water:'#a8d4e6', pillar:'#d8cfc0', shrine:'#fbe9b7', gate:'#f6d67c',
};

export function drawBoard(ctx, state, view) {
  const { tile } = LAYOUT;
  // Frame
  ctx.fillStyle = '#8a7a5c';
  ctx.fillRect(LAYOUT.boardX - 6, LAYOUT.boardY - 6, MAP_W * tile + 12, MAP_H * tile + 12);

  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const { px, py } = tilePx(x, y);
    const t = state.grid[y][x];
    ctx.fillStyle = t === 'plain' ? TILE_COLORS.plain[(x + y) % 2] : TILE_COLORS[t];
    ctx.fillRect(px, py, tile, tile);
    ctx.strokeStyle = 'rgba(138,122,92,.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + .5, py + .5, tile - 1, tile - 1);
    drawTerrainMark(ctx, t, px, py, tile);
  }

  // Next round's shadow: dashed indigo outline (plan one round ahead).
  const nextShadow = shadowTiles(state.grid, state.sunIdx + 1);
  ctx.strokeStyle = 'rgba(63,58,150,.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  for (const k of nextShadow) {
    if (state.shadow.has(k)) continue;
    const [x, y] = k.split(',').map(Number);
    const { px, py } = tilePx(x, y);
    ctx.strokeRect(px + 3, py + 3, tile - 6, tile - 6);
  }
  ctx.setLineDash([]);

  // This round's shadow: solid indigo wash + moon mark.
  for (const k of state.shadow) {
    const [x, y] = k.split(',').map(Number);
    const { px, py } = tilePx(x, y);
    ctx.fillStyle = 'rgba(52,48,150,.50)';
    ctx.fillRect(px, py, tile, tile);
    ctx.fillStyle = 'rgba(230,230,255,.9)';
    ctx.font = '13px Georgia, serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('☾', px + 4, py + 3);
  }


  if (state.danger) {
    for (const k of dangerTiles(state)) {
      const [x, y] = k.split(',').map(Number);
      const { px, py } = tilePx(x, y);
      ctx.fillStyle = 'rgba(220,60,50,.30)';
      ctx.fillRect(px, py, tile, tile);
      ctx.strokeStyle = 'rgba(200,40,35,.8)';
      ctx.strokeRect(px + 2, py + 2, tile - 4, tile - 4);
    }
  }

  // Move tiles (blue) and attack tiles (red) for the selected hero.
  if (view.moveTiles) for (const t of view.moveTiles.values()) {
    if (t.cost === 0) continue;
    const { px, py } = tilePx(t.x, t.y);
    ctx.fillStyle = 'rgba(45,110,220,.42)';
    ctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
    ctx.strokeStyle = 'rgba(30,90,200,.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 2, py + 2, tile - 4, tile - 4);
  }
  if (view.attackTiles) for (const t of view.attackTiles) {
    const { px, py } = tilePx(t.x, t.y);
    const foeThere = state.units.some(u => u.alive && u.side === 'foe' && u.x === t.x && u.y === t.y);
    ctx.fillStyle = foeThere ? 'rgba(225,55,45,.45)' : 'rgba(225,55,45,.20)';
    ctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
    ctx.strokeStyle = 'rgba(205,35,30,.95)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 2, py + 2, tile - 4, tile - 4);
  }
  if (view.skillTiles) for (const t of view.skillTiles) {
    const { px, py } = tilePx(t.x, t.y);
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 4]);
    ctx.strokeRect(px + 4, py + 4, tile - 8, tile - 8);
    ctx.setLineDash([]);
  }

  drawIntents(ctx, state);

  // Cursor / hover
  if (view.cursor) {
    const { px, py } = tilePx(view.cursor.x, view.cursor.y);
    ctx.strokeStyle = '#2b2b2b';
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 1.5, py + 1.5, tile - 3, tile - 3);
  }
}

function drawTerrainMark(ctx, t, px, py, tile) {
  const cx = px + tile / 2, cy = py + tile / 2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (t === 'forest') {
    ctx.fillStyle = '#4e7d46';
    for (const [ox, oy, r] of [[-14, 8, 13], [13, 10, 11], [0, -10, 15]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(cx - 3, cy + 12, 6, 12);
  } else if (t === 'pillar') {
    ctx.fillStyle = '#b8ab94'; ctx.fillRect(cx - 15, cy - 24, 30, 48);
    ctx.fillStyle = '#8a7a5c'; ctx.fillRect(cx - 19, cy - 28, 38, 9); ctx.fillRect(cx - 19, cy + 19, 38, 9);
    ctx.strokeStyle = 'rgba(90,76,52,.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - 7, cy - 15); ctx.lineTo(cx - 7, cy + 19);
    ctx.moveTo(cx + 7, cy - 15); ctx.lineTo(cx + 7, cy + 19); ctx.stroke();
  } else if (t === 'high') {
    ctx.strokeStyle = '#b8933f'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 12, py + tile - 14); ctx.lineTo(cx, py + 16); ctx.lineTo(px + tile - 12, py + tile - 14);
    ctx.stroke();
    ctx.fillStyle = '#8a6d1f'; ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('▲', cx, py + 14);
  } else if (t === 'water') {
    ctx.strokeStyle = 'rgba(40,110,160,.75)'; ctx.lineWidth = 3;
    for (const oy of [-14, 0, 14]) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const wx = px + 8 + i * 12, wy = cy + oy + (i % 2 ? -4 : 4);
        i === 0 ? ctx.moveTo(wx, wy) : ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }
  } else if (t === 'shrine') {
    ctx.fillStyle = '#c99612'; ctx.font = '34px Georgia, serif';
    ctx.fillText('✦', cx, cy - 2);
    ctx.strokeStyle = '#c99612'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 5, py + 5, tile - 10, tile - 10);
  } else if (t === 'gate') {
    ctx.fillStyle = '#a87b0a'; ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText('⚑', cx, cy);
    ctx.strokeStyle = '#a87b0a'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 5, py + 5, tile - 10, tile - 10);
  }
}

/** Arrows from each foe to its telegraphed tile + numbered damage badge. */
function drawIntents(ctx, state) {
  const badgeSeen = {};
  for (const intent of state.intents) {
    const foe = state.units.find(u => u.id === intent.unitId);
    if (!foe || !foe.alive) continue;
    if (intent.aoe) {
      for (const t of intent.aoe) {
        const { px, py } = tilePx(t.x, t.y);
        ctx.fillStyle = 'rgba(200,40,120,.30)';
        ctx.fillRect(px + 2, py + 2, LAYOUT.tile - 4, LAYOUT.tile - 4);
        ctx.strokeStyle = 'rgba(180,25,105,.95)'; ctx.lineWidth = 2.5;
        ctx.strokeRect(px + 2, py + 2, LAYOUT.tile - 4, LAYOUT.tile - 4);
      }
    }
    if (intent.kind === 'move') {
      // Advancing foes still show order + destination, dashed grey.
      const fromM = tileCenter(foe.x, foe.y), toM = tileCenter(intent.moveTo.x, intent.moveTo.y);
      ctx.strokeStyle = 'rgba(120,110,90,.85)'; ctx.lineWidth = 3; ctx.setLineDash([6,5]);
      ctx.beginPath(); ctx.moveTo(fromM.cx, fromM.cy - 18); ctx.lineTo(toM.cx, toM.cy - 18); ctx.stroke();
      ctx.setLineDash([]);
      const labelM = intent.order + ' · →';
      ctx.font = 'bold 15px Verdana, sans-serif';
      const wM = ctx.measureText(labelM).width + 14;
      ctx.fillStyle = '#7a7260';
      roundRect(ctx, toM.cx - wM/2, toM.cy - 56, wM, 24, 8); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      roundRect(ctx, toM.cx - wM/2, toM.cy - 56, wM, 24, 8); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(labelM, toM.cx, toM.cy - 43);
      continue;
    }
    const from = tileCenter(intent.moveTo.x, intent.moveTo.y);
    const to = tileCenter(intent.tx, intent.ty);
    // Arrow (offset so overlapping arrows stay readable)
    ctx.strokeStyle = '#c0272d';
    ctx.fillStyle = '#c0272d';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(from.cx, from.cy - 18); ctx.lineTo(to.cx, to.cy - 18); ctx.stroke();
    const ang = Math.atan2((to.cy - 18) - (from.cy - 18), to.cx - from.cx);
    ctx.beginPath();
    ctx.moveTo(to.cx, to.cy - 18);
    ctx.lineTo(to.cx - 13 * Math.cos(ang - .45), to.cy - 18 - 13 * Math.sin(ang - .45));
    ctx.lineTo(to.cx - 13 * Math.cos(ang + .45), to.cy - 18 - 13 * Math.sin(ang + .45));
    ctx.closePath(); ctx.fill();
    // Badge: resolve order + exact damage, e.g. "2 · 7"
    const label = intent.order + ' · ' + intent.dmg;
    ctx.font = 'bold 17px Verdana, sans-serif';
    const w = ctx.measureText(label).width + 16;
    const stackKey = intent.tx + ',' + intent.ty;
    const stack = badgeSeen[stackKey] = (badgeSeen[stackKey] || 0) + 1;
    const bx = to.cx - w / 2 + (stack - 1) * 58, by = to.cy - 58 - (stack - 1) * 28;
    ctx.fillStyle = '#c0272d';
    roundRect(ctx, bx, by, w, 26, 8); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; roundRect(ctx, bx, by, w, 26, 8); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + w / 2, by + 14);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
