// Six campaign maps as ASCII. Terrain: . plain  F forest  ^ high ground
// ~ water  # pillar  S shrine  G gate. Heroes enter from the west edge.
// Objectives vary: rout, defend the shrine, seize the gate, waves, boss.

export const MAP_W = 12, MAP_H = 9;

export const MAPS = [
  { name:'1 · First Shadow', objective:'rout', par:5,
    objectiveText:'Rout all foes',
    rows:[
      '....F.......',
      '..F....#....',
      '.....F......',
      '.^^....~~...',
      '.^^..#..~~..',
      '.....F......',
      '..F.....#...',
      '....F.......',
      '......F.....'],
    heroes:[[0,2],[0,4],[0,6],[1,3],[1,5]],
    foes:[['raider',8,2],['raider',9,5],['slinger',10,3],['runner',8,7],['shieldbearer',9,4]] },
  { name:'2 · Shrine of Noon', objective:'defend', par:5, defendRounds:5,
    objectiveText:'Defend the shrine — survive 5 rounds',
    rows:[
      '....F...F...',
      '..#.....#...',
      '.....FF.....',
      '.^^...S...F.',
      '.^^..F......',
      '......#..~~.',
      '..F......~~.',
      '....F..#....',
      '......F.....'],
    heroes:[[3,2],[3,6],[4,4],[2,3],[2,5]],
    foes:[['raider',10,1],['runner',11,4],['slinger',10,7],['raider',9,3],['hexer',11,6],['runner',10,5]] },
  { name:'3 · Seize the Gate', objective:'seize', par:6,
    objectiveText:'Seize the golden gate (east)',
    rows:[
      '....~~......',
      '..F.~~..#...',
      '....~~..F...',
      '.^^.....^^..',
      '....#....G..',
      '.^^.....^^..',
      '....~~..F...',
      '..F.~~..#...',
      '....~~......'],
    heroes:[[0,2],[0,4],[0,6],[1,3],[1,5]],
    foes:[['shieldbearer',8,4],['raider',7,2],['raider',7,6],['slinger',10,2],['brute',9,5],['hexer',10,7]] },
  { name:'4 · Two Waves of Spears', objective:'rout', par:8, wave2:[['raider',11,1],['runner',11,7],['hexer',11,4]],
    objectiveText:'Rout all foes — a second wave is coming',
    rows:[
      '..F.....F...',
      '....#.......',
      '.^^...~~..F.',
      '.^^...~~....',
      '.....F..#...',
      '....#.......',
      '..F...~~..F.',
      '......~~....',
      '....F.....#.'],
    heroes:[[0,2],[0,4],[0,6],[1,3],[1,5]],
    foes:[['raider',8,2],['raider',8,6],['slinger',10,4],['brute',9,4],['runner',7,0]] },
  { name:'5 · Hexfire Vigil', objective:'defend', par:6, defendRounds:6,
    objectiveText:'Defend the shrine — survive 6 rounds',
    rows:[
      '...F....F...',
      '..#..FF..#..',
      '.....S......',
      '.^^..F...^^.',
      '....#...#...',
      '.^^......^^.',
      '....F..F....',
      '..#......#..',
      '...F....F...'],
    heroes:[[3,1],[3,4],[4,2],[2,3],[2,5]],
    foes:[['hexer',10,2],['hexer',10,6],['raider',9,4],['runner',11,0],['runner',11,8],['shieldbearer',9,3],['slinger',11,4]] },
  { name:'6 · The Sundial Tyrant', objective:'boss', par:8,
    objectiveText:'Defeat the Sundial Tyrant',
    rows:[
      '....F...F...',
      '..#.......#.',
      '.....^^.....',
      '.F..^^^^..F.',
      '....^SS^....',
      '.F..^^^^..F.',
      '.....^^.....',
      '..#.......#.',
      '....F...F...'],
    heroes:[[0,2],[0,4],[0,6],[1,3],[1,5]],
    foes:[['tyrant',9,4],['shieldbearer',8,3],['shieldbearer',8,5],['hexer',10,1],['slinger',10,7],['raider',7,4]] },
];

export function terrainGrid(map) {
  return map.rows.map(row => [...row].map(ch =>
    ch === 'F' ? 'forest' : ch === '^' ? 'high' : ch === '~' ? 'water' :
    ch === '#' ? 'pillar' : ch === 'S' ? 'shrine' : ch === 'G' ? 'gate' : 'plain'));
}
export function findTerrain(grid, kind) {
  const out = [];
  grid.forEach((row, y) => row.forEach((t, x) => { if (t === kind) out.push({ x, y }); }));
  return out;
}
