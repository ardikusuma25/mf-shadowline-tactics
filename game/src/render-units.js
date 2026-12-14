// Unit rendering: teal heroes, coral foes, class glyphs, HP bars with
// numbers, ready/done state, selection ring, damage numbers and lunges.

import { tileCenter, LAYOUT } from './render-board.js';
import { key } from './shadow-and-terrain.js';

export function drawUnits(ctx, state, view, now) {
  const sorted = [...state.units].filter(u => u.alive).sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const { cx, cy } = tileCenter(unit.x, unit.y);
    const bob = Math.sin(now / 450 + unit.id * 1.7) * 1.6;
    const lunge = unit.lunge > 0 ? Math.sin((1 - unit.lunge) * Math.PI) * 10 : 0;
    const lx = cx + (unit.lungeDx || 0) * lunge;
    const ly = cy + bob + (unit.lungeDy || 0) * lunge;
    const hero = unit.side === 'hero';
    const r = unit.boss ? 27 : 22;

    // Ground shadow
    ctx.fillStyle = 'rgba(70,58,35,.28)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 24, r * .85, 7, 0, 0, Math.PI * 2); ctx.fill();

    if (view.selectedId === unit.id) {
      ctx.strokeStyle = '#f2b705'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(242,183,5,.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 34 + Math.sin(now / 200) * 2, 0, Math.PI * 2); ctx.stroke();
    }
    if (state.shadow.has(key(unit.x, unit.y))) {
      ctx.strokeStyle = 'rgba(120,115,255,.95)'; ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Body
    const grad = ctx.createRadialGradient(lx - 8, ly - 10, 4, lx, ly, r + 4);
    if (hero) { grad.addColorStop(0, '#3ec6b8'); grad.addColorStop(1, '#0e7c74'); }
    else if (unit.boss) { grad.addColorStop(0, '#ff9a5c'); grad.addColorStop(1, '#b02a1e'); }
    else { grad.addColorStop(0, '#ff8a70'); grad.addColorStop(1, '#d94f3d'); }
    ctx.fillStyle = unit.flash > 0 ? '#ffffff' : grad;
    ctx.strokeStyle = hero ? '#08544e' : '#7e1d12';
    ctx.lineWidth = 3;
    // Distinct silhouette per class/kind, glyph kept inside.
    shapePath(ctx, unit.kind, lx, ly, unit.boss ? 30 : r);
    ctx.fill(); ctx.stroke();

    // Class glyph + tiny weapon mark
    ctx.fillStyle = '#fff';
    ctx.font = 'bold ' + (unit.boss ? 30 : 24) + 'px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(unit.glyph, lx, ly + 1);

    // Done heroes dim with a check
    if (hero && unit.done) {
      ctx.fillStyle = 'rgba(246,240,221,.55)';
      shapePath(ctx, unit.kind, lx, ly, r); ctx.fill();
      ctx.fillStyle = '#0e7c74'; ctx.font = 'bold 20px Verdana, sans-serif';
      ctx.fillText('✓', lx + 16, ly - 16);
    }
    if (hero && !unit.done && state.phase === 'player') {
      ctx.fillStyle = '#f2b705';
      ctx.beginPath(); ctx.arc(lx + 17, ly - 17, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a6d1f'; ctx.lineWidth = 1.5; ctx.stroke();
    }

    // HP bar + number
    const bw = 52, bx = cx - bw / 2, by = cy + 27;
    ctx.fillStyle = 'rgba(40,32,18,.85)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 13);
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = frac > .5 ? '#57b24a' : frac > .25 ? '#e8a13a' : '#d93a2b';
    ctx.fillRect(bx, by, bw * frac, 11);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Verdana, sans-serif';
    ctx.fillText(unit.hp + '/' + unit.maxHp, cx, by + 6);
  }

  // Floating damage / heal numbers
  for (const f of state.floaters) {
    const { cx, cy } = tileCenter(f.x, f.y);
    const rise = (1 - f.life) * 44;
    ctx.globalAlpha = Math.min(1, f.life * 2);
    ctx.font = 'bold 30px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(40,30,10,.85)';
    ctx.strokeText(f.text, cx, cy - 34 - rise);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, cy - 34 - rise);
    ctx.globalAlpha = 1;
  }
  // Hit sparks
  for (const p of state.particles) {
    const { cx, cy } = tileCenter(p.x, p.y);
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(cx + p.vx * (1 - p.life) * 40, cy + p.vy * (1 - p.life) * 40, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
export { LAYOUT };

/** Silhouette per class: shield hexagon, spear diamond, bow triangle,
 *  flask circle, chevron, foe squares/stars — readable at a glance. */
function shapePath(ctx, kind, x, y, r) {
  const poly = (n, rot, rr = r) => {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = rot + i * Math.PI * 2 / n;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
  };
  switch (kind) {
    case 'warden': case 'shieldbearer': poly(6, Math.PI / 6); break;      // shield
    case 'lancer': case 'runner': poly(4, 0, r + 3); break;                 // spear diamond
    case 'archer': case 'slinger': poly(3, -Math.PI / 2, r + 4); break;    // bow triangle
    case 'skirmisher':                                                      // chevron
      ctx.beginPath();
      ctx.moveTo(x - r, y + r * .8); ctx.lineTo(x, y - r); ctx.lineTo(x + r, y + r * .8);
      ctx.lineTo(x, y + r * .25); ctx.closePath(); break;
    case 'brute': poly(4, Math.PI / 4, r + 2); break;                      // heavy square
    case 'hexer': poly(5, -Math.PI / 2, r + 2); break;                     // hex pentagon
    case 'tyrant': poly(8, Math.PI / 8, r); break;                         // sundial octagon
    default: ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);           // flask / raider
  }
}
