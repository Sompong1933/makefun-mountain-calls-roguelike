// The mountain's creatures, each with its own behaviour -- the point of the
// game is that an ordinary encounter is a decision, not a bump. Wolves hunt
// you down. Goats charge in a straight line when you line up with them.
// Crows run away and call a friend toward you. Trolls are slow and hit like
// a landslide. Wisps shoot from a distance and never come close. The beast
// is a troll that does not wait.
import { int, pick } from './random.js';

export const ENEMIES = {
  wolf: { name: 'Wolf', glyph: 'w', hp: 6, dmg: 2, xp: 1 },
  goat: { name: 'Goat', glyph: 'g', hp: 8, dmg: 3, xp: 1 },
  crow: { name: 'Crow', glyph: 'c', hp: 4, dmg: 1, xp: 1 },
  troll: { name: 'Troll', glyph: 'T', hp: 14, dmg: 5, xp: 2 },
  wisp: { name: 'Wisp', glyph: 'o', hp: 5, dmg: 2, xp: 1 },
  beast: { name: 'The Beast', glyph: 'B', hp: 20, dmg: 4, xp: 3 },
};

export function spawnEnemy(kind, x, y) {
  const def = ENEMIES[kind];
  return { kind, x, y, hp: def.hp, maxHp: def.hp, moved: false };
}

function dist(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

function stepToward(e, target, canStep) {
  const dx = Math.sign(target.x - e.x);
  const dy = Math.sign(target.y - e.y);
  // Prefer the axis with the bigger gap, so the chase looks deliberate.
  const order = Math.abs(target.x - e.x) >= Math.abs(target.y - e.y)
    ? [[dx, 0], [0, dy], [dx, dy]]
    : [[0, dy], [dx, 0], [dx, dy]];
  for (const [sx, sy] of order) {
    if ((sx !== 0 || sy !== 0) && canStep(e.x + sx, e.y + sy)) {
      e.x += sx;
      e.y += sy;
      return true;
    }
  }
  return false;
}

function stepAway(e, target, canStep) {
  const dx = Math.sign(e.x - target.x);
  const dy = Math.sign(e.y - target.y);
  const order = [[dx, 0], [0, dy], [dx, dy], [-dx, 0], [0, -dy]];
  for (const [sx, sy] of order) {
    if ((sx !== 0 || sy !== 0) && canStep(e.x + sx, e.y + sy)) {
      e.x += sx;
      e.y += sy;
      return true;
    }
  }
  return false;
}

// One enemy's turn. `api` is the world interface main.js provides:
// canStep(x, y) (free floor, no creature on it), player, rng, log(msg),
// damagePlayer(n, who) and callForHelp(e) (a crow's cry). Returns nothing;
// damage is applied through api.damagePlayer so the log stays in one place.
export function enemyTurn(e, api) {
  const p = api.player;
  const d = dist(e, p);
  switch (e.kind) {
    case 'wolf': {
      if (d <= 1) api.damagePlayer(ENEMIES.wolf.dmg, 'Wolf');
      else stepToward(e, p, api.canStep);
      break;
    }
    case 'goat': {
      if (d <= 1) {
        api.damagePlayer(ENEMIES.goat.dmg, 'Goat');
      } else if ((e.x === p.x || e.y === p.y) && d <= 5) {
        // A clear straight line: charge two tiles at the traveller.
        stepToward(e, p, api.canStep);
        if (dist(e, p) > 1) stepToward(e, p, api.canStep);
        if (dist(e, p) <= 1) api.damagePlayer(ENEMIES.goat.dmg, 'Goat');
      } else if (d <= 4) {
        stepToward(e, p, api.canStep);
      } else {
        // Graze: drift one tile at random.
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const [sx, sy] = pick(api.rng, dirs);
        if (api.canStep(e.x + sx, e.y + sy)) { e.x += sx; e.y += sy; }
      }
      break;
    }
    case 'crow': {
      if (d <= 3) {
        // Flee -- and cry out, pulling the nearest other crow toward you.
        stepAway(e, p, api.canStep);
        api.callForHelp(e);
      } else if (d <= 6) {
        stepToward(e, p, api.canStep);
      }
      break;
    }
    case 'troll': {
      // Slow: only moves on every second turn.
      e.moved = !e.moved;
      if (d <= 1) api.damagePlayer(ENEMIES.troll.dmg, 'Troll');
      else if (e.moved) stepToward(e, p, api.canStep);
      break;
    }
    case 'wisp': {
      if (d <= 3) {
        // Ranged attack: a cold spark from where it stands. It never closes in.
        api.damagePlayer(ENEMIES.wisp.dmg, 'Wisp');
      } else {
        stepToward(e, p, api.canStep);
      }
      break;
    }
    case 'beast': {
      if (d <= 1) api.damagePlayer(ENEMIES.beast.dmg, 'The Beast');
      else stepToward(e, p, api.canStep);
      break;
    }
    default:
      break;
  }
}

// How many of each creature a region gets, seeded. Region 1 stays safe.
export function regionEnemyKinds(rng, regionId) {
  const pool = ['wolf', 'goat', 'crow', 'wisp', 'wolf', 'goat', 'crow', 'troll'];
  const n = int(rng, 2, 3);
  const kinds = [];
  for (let i = 0; i < n; i += 1) kinds.push(pick(rng, pool));
  return kinds;
}
