// Combat: one bump is one swing. Damage is a small seeded roll so a fight
// is never a coin flip, and a wisp's ranged spark is resolved here too so
// the log always names who hurt whom.
import { int } from './random.js';
import { ENEMIES } from './enemies.js';

// The traveller swings at the creature on (x, y). Returns the log line, or
// null when nothing is there to hit.
export function playerAttack(state, x, y) {
  const foe = state.enemies.find((e) => e.x === x && e.y === y);
  if (!foe) return null;
  const dmg = 3 + int(state.rng, 0, 2);
  foe.hp -= dmg;
  if (foe.hp <= 0) {
    state.enemies = state.enemies.filter((e) => e !== foe);
    state.kills += 1;
    let line = `You strike the ${ENEMIES[foe.kind].name} for ${dmg} -- it falls.`;
    if (foe.kind === 'beast') {
      // main.js completes the quest (and shifts the pass) on this flag.
      state.questDonePending = true;
      line += ' THE BEAST IS DRIVEN OUT!';
    }
    return line;
  }
  return `You strike the ${ENEMIES[foe.kind].name} for ${dmg} (hp ${foe.hp}/${foe.maxHp}).`;
}

// A creature (or the mountain itself) hurts the traveller. Returns false
// when the traveller is still standing, true when the run ends.
export function hurtPlayer(state, amount, source) {
  state.player.hp -= amount;
  state.log.push(`${source} hits you for ${amount}.`);
  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.screen = 'over';
    state.outcome = 'slain';
    return true;
  }
  return false;
}

// Lure: throw a stone. The nearest creature within six tiles steps toward
// the sound -- toward you. Costs a turn. Good for pulling a wisp out of
// cover, or a wolf into a chokepoint where it cannot flank you.
export function lure(state) {
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    const d = Math.max(Math.abs(e.x - state.player.x), Math.abs(e.y - state.player.y));
    if (d <= 6 && d < bestD) { best = e; bestD = d; }
  }
  if (!best) return 'You toss a stone. Nothing answers.';
  const dx = Math.sign(state.player.x - best.x);
  const dy = Math.sign(state.player.y - best.y);
  const nx = best.x + dx;
  const ny = best.y + dy;
  if (state.canStep(nx, ny)) { best.x = nx; best.y = ny; }
  return `You toss a stone -- the ${ENEMIES[best.kind].name} turns toward the sound.`;
}
