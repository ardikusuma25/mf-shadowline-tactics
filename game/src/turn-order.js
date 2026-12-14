// The turn-order rail: heroes first (ready bright, done dim), then foes
// in the exact order their telegraphed intents will resolve.

export function turnOrder(state) {
  const heroes = state.units
    .filter(u => u.alive && u.side === 'hero')
    .sort((a, b) => b.speed - a.speed)
    .map(u => ({ unit:u, label:u.glyph, state:u.done ? 'done' : 'ready' }));
  const foes = [...state.intents]
    .sort((a, b) => a.order - b.order)
    .map(intent => {
      const unit = state.units.find(u => u.id === intent.unitId);
      return unit && unit.alive
        ? { unit, label:unit.glyph, state:'foe', order:intent.order }
        : null;
    })
    .filter(Boolean);
  return [...heroes, ...foes];
}
