// The two rosters: five hero classes and seven foe kinds (six + the boss).
// Every class differs in move, range, damage and its cooldown skill.

export const HERO_DEFS = [
  { kind:'warden',    name:'Warden',    glyph:'W', hp:22, move:4, range:[1,1], atk:7, speed:5,
    skill:'Shield Slam', skillCd:3, skillText:'+2 dmg, push 1 (slam / drown)',
    blurb:'Sword & shield. Every blow shoves.' },
  { kind:'lancer',    name:'Lancer',    glyph:'L', hp:18, move:5, range:[1,2], atk:6, speed:7,
    skill:'Piercing Line', skillCd:2, skillText:'Hits target and the foe behind',
    blurb:'Long spear, strikes through ranks.' },
  { kind:'archer',    name:'Archer',    glyph:'A', hp:15, move:4, range:[2,3], atk:6, speed:6,
    skill:'Arrow Rain', skillCd:3, skillText:'Cross AoE, 4 dmg, range 2-4',
    blurb:'Range 2-3, +1 range on high ground.' },
  { kind:'alchemist', name:'Alchemist', glyph:'C', hp:16, move:4, range:[1,2], atk:5, speed:4,
    skill:'Mend', skillCd:2, skillText:'Heal an ally 6 HP (range 0-2)',
    blurb:'Splash flask: neighbours take 2.' },
  { kind:'skirmisher',name:'Skirmisher',glyph:'K', hp:17, move:6, range:[1,1], atk:6, speed:9,
    skill:'Dash & Swap', skillCd:2, skillText:'Swap places with a unit within 3',
    blurb:'Fastest feet on the sundial.' },
];

export const FOE_DEFS = {
  raider:      { name:'Raider',       glyph:'R', hp:13, move:4, range:[1,1], atk:5, speed:6, blurb:'Plain blade, honest threat.' },
  brute:       { name:'Brute',        glyph:'B', hp:24, move:3, range:[1,1], atk:8, speed:3, pushResist:true, blurb:'Too heavy to shove.' },
  slinger:     { name:'Slinger',      glyph:'S', hp:11, move:4, range:[2,3], atk:5, speed:7, blurb:'Stones from range 2-3.' },
  hexer:       { name:'Hexer',        glyph:'H', hp:12, move:3, range:[2,4], atk:5, speed:4, aoe:true, blurb:'Telegraphs a cross of hexfire.' },
  runner:      { name:'Runner',       glyph:'N', hp:10, move:6, range:[1,1], atk:4, speed:10, blurb:'Move 6 — hunts the shrine.' },
  shieldbearer:{ name:'Shieldbearer', glyph:'D', hp:18, move:3, range:[1,1], atk:5, speed:2, cover:true, blurb:'Adjacent allies take -2.' },
  tyrant:      { name:'Sundial Tyrant',glyph:'★', hp:38, move:3, range:[1,4], atk:7, speed:1, aoe:true, boss:true,
                 blurb:'Great cross AoE; calls raiders at half HP.' },
};

let nextId = 1;
export function makeHero(def, x, y, bonus = { hp:0, atk:0 }) {
  return { id: nextId++, side:'hero', kind:def.kind, name:def.name, glyph:def.glyph,
    x, y, hp:def.hp + bonus.hp, maxHp:def.hp + bonus.hp, move:def.move,
    range:[...def.range], atk:def.atk + bonus.atk, speed:def.speed,
    skill:def.skill, skillCd:def.skillCd, skillText:def.skillText, blurb:def.blurb,
    cd:0, done:false, moved:false, alive:true, lunge:0, flash:0 };
}
export function makeFoe(kind, x, y) {
  const def = FOE_DEFS[kind];
  return { id: nextId++, side:'foe', kind, name:def.name, glyph:def.glyph,
    x, y, hp:def.hp, maxHp:def.hp, move:def.move, range:[...def.range],
    atk:def.atk, speed:def.speed, blurb:def.blurb, aoe:!!def.aoe,
    pushResist:!!def.pushResist, cover:!!def.cover, boss:!!def.boss,
    cd:0, done:false, moved:false, alive:true, lunge:0, flash:0, summoned:false };
}
export const unitAt = (units, x, y) => units.find(u => u.alive && u.x === x && u.y === y) || null;
export const heroesOf = units => units.filter(u => u.alive && u.side === 'hero');
export const foesOf = units => units.filter(u => u.alive && u.side === 'foe');
