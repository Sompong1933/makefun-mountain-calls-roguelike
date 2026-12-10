// Gear: three tools that gate danger, two consumables, one pack. The pack
// holds at most three items, so every pickup is a choice: the rope that
// crosses a chasm, the torch that lights the dark, or the cloak that keeps
// the snow off -- you cannot carry the answer to everything at once.
export const GEAR = {
  rope: { name: 'Rope', glyph: '=', blurb: 'cross chasms (~)' },
  torch: { name: 'Torch', glyph: '!', blurb: 'walk dark floors (:) unhurt; breaks curses' },
  cloak: { name: 'Warm Cloak', glyph: 'C', blurb: 'ignore the snowstorm' },
  herb: { name: 'Herb', glyph: '+', blurb: 'press H: heal 6 HP' },
  smoke: { name: 'Smoke Bomb', glyph: 'S', blurb: 'press X: foes near you flee' },
};

export const PACK_MAX = 3;

export function gearLabel(kind) {
  return GEAR[kind] ? GEAR[kind].name : kind;
}

export function isTool(kind) {
  return kind === 'rope' || kind === 'torch' || kind === 'cloak';
}

// What a piece of gear lets its carrier do. Used by the walkability rules
// and the curse-breaking check in main.js.
export function canCrossChasm(pack) {
  return pack.includes('rope');
}

export function canWalkDark(pack) {
  return pack.includes('torch');
}

export function canEndureSnow(pack) {
  return pack.includes('cloak');
}
