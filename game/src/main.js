// The game itself: one state object, one turn at a time. A turn is a key
// press -- move, fight, lure, use an item -- and then every creature in the
// pass takes its turn. Nothing here runs on a timer, so the game is exactly
// as fast as the player's thinking.
import { createRandom, int, pick } from './random.js';
import { generateWorld, regionOf, regionTerrain, randomOpenTile, shiftPass } from './world.js';
import { makeQuest } from './quest.js';
import { GEAR, PACK_MAX, canCrossChasm, canWalkDark, canEndureSnow } from './gear.js';
import { ENEMIES, spawnEnemy, enemyTurn, regionEnemyKinds } from './enemies.js';
import { playerAttack, hurtPlayer, lure } from './combat.js';

export function newGame(seed) {
  const world = generateWorld(seed);
  const rng = world.rng;
  const quest = makeQuest(rng, world);
  const state = {
    seed,
    world,
    rng,
    quest,
    player: { x: 0, y: 0, hp: 20, maxHp: 20 },
    enemies: [],
    items: [],
    pack: [],
    turns: 0,
    kills: 0,
    visited: new Set([1]),
    log: [],
    screen: 'title',
    outcome: null,
    shifted: false,
  };
  const taken = [];
  const place = (regionId) => {
    const p = randomOpenTile(world, regionId, rng, taken);
    taken.push(p);
    return p;
  };
  // The traveller starts in Pinefoot, near the standing stone.
  const start = place(1);
  state.player.x = start.x;
  state.player.y = start.y;
  const stone = place(1);
  state.items.push({ kind: 'stone', x: stone.x, y: stone.y });
  state.stone = stone;
  // Gear, scattered where a traveller can reach it without the gear itself.
  const gearSpots = [
    ['rope', int(rng, 2, 4)],
    ['torch', quest.type === 'curse' ? int(rng, 2, 5) : int(rng, 3, 5)],
    ['cloak', int(rng, 4, 6)],
    ['herb', int(rng, 2, 9)], ['herb', int(rng, 2, 9)], ['herb', int(rng, 2, 9)],
    ['smoke', int(rng, 2, 9)], ['smoke', int(rng, 2, 9)],
  ];
  // A curse quest needs its torch outside the target region, or the shrine
  // could sit behind the dark it is meant to light.
  for (const [kind, regionId] of gearSpots) {
    let region = regionId;
    if (kind === 'torch' && quest.type === 'curse' && region === quest.targetRegion) region = region === 9 ? 2 : region + 1;
    const p = place(region);
    state.items.push({ kind, x: p.x, y: p.y });
  }
  // The quest's objective in its region.
  if (quest.type === 'relic') {
    const p = place(quest.targetRegion);
    state.items.push({ kind: 'relic', x: p.x, y: p.y });
    quest.objective = p;
  } else if (quest.type === 'curse') {
    const p = place(quest.targetRegion);
    state.items.push({ kind: 'shrine', x: p.x, y: p.y });
    quest.objective = p;
  }
  // Creatures in every region but the trailhead.
  for (let regionId = 2; regionId <= 9; regionId += 1) {
    for (const kind of regionEnemyKinds(rng, regionId)) {
      const p = place(regionId);
      state.enemies.push(spawnEnemy(kind, p.x, p.y));
    }
  }
  if (quest.type === 'beast') {
    const p = place(quest.targetRegion);
    state.enemies.push(spawnEnemy('beast', p.x, p.y));
    quest.objective = p;
  }
  state.log.push(`Seed ${seed}: ${quest.title}.`);
  state.log.push('Read the standing stone (i) in Pinefoot for the true clue.');
  // The lure action moves a creature one step: it needs the same "free
  // floor" test the creatures use, so it lives on the state.
  state.canStep = (x, y) => enemyCanStep(state, x, y);
  return state;
}

function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= 60 || y >= 27) return '#';
  return state.world.grid[y][x];
}

function enemyAt(state, x, y) {
  return state.enemies.find((e) => e.x === x && e.y === y);
}

function itemAt(state, x, y) {
  return state.items.find((i) => i.x === x && i.y === y);
}

export function playerCanStep(state, x, y) {
  const tile = tileAt(state, x, y);
  if (tile === '#' || tile === '%' || tile === '*' || tile === '"') return false;
  if (tile === '~' && !canCrossChasm(state.pack)) return false;
  if (enemyAt(state, x, y)) return false;
  return true;
}

function enemyCanStep(state, x, y) {
  const tile = tileAt(state, x, y);
  if (tile === '#' || tile === '%' || tile === '*' || tile === '"') return false;
  if (x === state.player.x && y === state.player.y) return false;
  if (enemyAt(state, x, y)) return false;
  return true;
}

// The pass changes the moment the quest is done: the way back is never the
// way out. One shift per run, announced loudly.
function completeQuest(state, line) {
  state.quest.done = true;
  state.log.push(line);
  if (!state.shifted) {
    state.shifted = true;
    state.log.push(shiftPass(state.world, state.rng));
    // The creatures migrate too: two of them wander off to new regions.
    for (let i = 0; i < 2; i += 1) {
      const e = pick(state.rng, state.enemies);
      if (!e) break;
      const p = randomOpenTile(state.world, int(state.rng, 2, 9), state.rng, []);
      e.x = p.x;
      e.y = p.y;
    }
    state.log.push('Hooves and wings stir in the distance -- the creatures have moved.');
  }
  state.log.push('Quest done. Return to Pinefoot (region 1) to finish the run.');
}

function pickup(state) {
  const it = itemAt(state, state.player.x, state.player.y);
  if (!it) return;
  if (it.kind === 'relic') {
    state.items = state.items.filter((i) => i !== it);
    completeQuest(state, 'You lift the Sun Relic -- it is warm as a coal. THE RELIC IS YOURS.');
    return;
  }
  if (it.kind === 'shrine' || it.kind === 'stone') return; // examined, not carried
  if (state.pack.length >= PACK_MAX) {
    state.log.push(`Your pack is full (${PACK_MAX}). Press D to drop something first.`);
    return;
  }
  state.pack.push(it.kind);
  state.items = state.items.filter((i) => i !== it);
  state.log.push(`You take the ${GEAR[it.kind].name} (${GEAR[it.kind].blurb}).`);
}

export function movePlayer(state, dx, dy) {
  if (state.screen !== 'play') return;
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  const foe = enemyAt(state, nx, ny);
  if (foe) {
    state.log.push(playerAttack(state, nx, ny));
    if (state.questDonePending) {
      delete state.questDonePending;
      completeQuest(state, 'The beast is driven out -- the mountain is quieter already.');
    }
    endTurn(state);
    return;
  }
  if (!playerCanStep(state, nx, ny)) {
    const tile = tileAt(state, nx, ny);
    if (tile === '~') state.log.push('A chasm gapes -- you need a Rope (=) to cross.');
    else if (tile === '#' || tile === '%' || tile === '*' || tile === '"') state.log.push('No way through there.');
    return; // blocked: no turn spent
  }
  state.player.x = nx;
  state.player.y = ny;
  const region = regionOf(nx, ny);
  if (!state.visited.has(region)) {
    state.visited.add(region);
    state.log.push(`Region ${region}/9 -- you enter a new stretch of the pass.`);
  }
  const tile = tileAt(state, nx, ny);
  if (tile === ':' && !canWalkDark(state.pack)) {
    hurtPlayer(state, 1, 'The dark');
    state.log.push('You stumble in the dark -- a Torch (!) would light the way.');
  }
  if (tile === ',' ) state.turns += 1; // marsh sucks at your boots: a slow step
  pickup(state);
  if (state.quest.done && region === 1) {
    state.screen = 'over';
    state.outcome = 'won';
    state.log.push('You walk home to Pinefoot. The mountain lets you go.');
    return;
  }
  endTurn(state);
}

function snowTick(state) {
  const region = regionOf(state.player.x, state.player.y);
  if (regionTerrain(state.world, region) !== 'snow') return;
  if (canEndureSnow(state.pack)) return;
  if (state.turns > 0 && state.turns % 6 === 0) {
    hurtPlayer(state, 1, 'The snowstorm');
    state.log.push('The cold bites through your coat -- a Warm Cloak (C) would help.');
  }
}

export function endTurn(state) {
  if (state.screen !== 'play') return;
  state.turns += 1;
  const api = {
    player: state.player,
    rng: state.rng,
    canStep: (x, y) => enemyCanStep(state, x, y),
    damagePlayer: (n, who) => hurtPlayer(state, n, who),
    callForHelp: (caller) => {
      let best = null;
      let bestD = Infinity;
      for (const e of state.enemies) {
        if (e === caller || e.kind !== 'crow') continue;
        const d = Math.max(Math.abs(e.x - caller.x), Math.abs(e.y - caller.y));
        if (d <= 5 && d < bestD) { best = e; bestD = d; }
      }
      if (best) {
        const dx = Math.sign(state.player.x - best.x);
        const dy = Math.sign(state.player.y - best.y);
        if (enemyCanStep(state, best.x + dx, best.y + dy)) { best.x += dx; best.y += dy; }
        state.log.push('A crow cries out -- another crow answers and closes in!');
      }
    },
  };
  for (const e of state.enemies.slice()) {
    if (state.screen !== 'play') break;
    enemyTurn(e, api);
  }
  if (state.screen === 'play') snowTick(state);
  if (state.player.hp <= 0 && state.screen === 'play') {
    state.screen = 'over';
    state.outcome = 'slain';
  }
}

// One-key actions. Returns nothing; the log tells the story.
export function doAction(state, key) {
  if (state.screen === 'title') {
    if (key === 'Enter') {
      state.screen = 'play';
      state.log.push('You step onto the pass. Nine regions between you and the quest.');
    }
    return;
  }
  if (state.screen === 'over') return;
  const p = state.player;
  const near = (kind) => state.items.some((i) => i.kind === kind
    && Math.max(Math.abs(i.x - p.x), Math.abs(i.y - p.y)) <= 1);
  switch (key) {
    case 'wait':
      state.log.push('You hold still and listen to the mountain.');
      endTurn(state);
      break;
    case 'lure':
      state.log.push(lure(state));
      endTurn(state);
      break;
    case 'herb': {
      const i = state.pack.indexOf('herb');
      if (i === -1) { state.log.push('No Herb (+) in your pack.'); return; }
      state.pack.splice(i, 1);
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 6);
      state.log.push(`You chew the Herb. (+6 HP, now ${state.player.hp}/${state.player.maxHp})`);
      endTurn(state);
      break;
    }
    case 'smoke': {
      const i = state.pack.indexOf('smoke');
      if (i === -1) { state.log.push('No Smoke Bomb (S) in your pack.'); return; }
      state.pack.splice(i, 1);
      let fled = 0;
      for (const e of state.enemies) {
        const d = Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y));
        if (d <= 3) {
          fled += 1;
          for (let s = 0; s < 2; s += 1) {
            const dx = Math.sign(e.x - p.x);
            const dy = Math.sign(e.y - p.y);
            if (enemyCanStep(state, e.x + dx, e.y + dy)) { e.x += dx; e.y += dy; }
            else break;
          }
        }
      }
      state.log.push(fled > 0 ? `Smoke blooms -- ${fled} ${fled === 1 ? 'foe flees' : 'foes flee'} into the dark.` : 'Smoke blooms -- but nothing was close enough to scare.');
      endTurn(state);
      break;
    }
    case 'drop': {
      if (state.pack.length === 0) { state.log.push('Your pack is empty -- nothing to drop.'); return; }
      if (itemAt(state, p.x, p.y)) { state.log.push('Something already lies here. Step aside to drop.'); return; }
      const kind = state.pack.shift();
      state.items.push({ kind, x: p.x, y: p.y });
      state.log.push(`You set down the ${GEAR[kind].name}. The pack has room again.`);
      break; // dropping is free: a choice, not a turn
    }
    case 'examine': {
      if (near('stone')) {
        state.quest.clueFound = true;
        state.log.push(state.quest.clue);
      } else if (near('shrine')) {
        state.log.push('The shrine hums with a bound curse. Torchlight (B, with !) breaks it.');
      } else if (near('relic')) {
        state.log.push('The Sun Relic glints in the dust. Step onto it to take it.');
      } else {
        state.log.push('Nothing here worth a closer look.');
      }
      break; // examining is free
    }
    case 'breakCurse': {
      if (!near('shrine')) { state.log.push('No shrine within reach.'); return; }
      if (!state.pack.includes('torch')) {
        state.log.push('The curse laughs at bare hands -- you need a Torch (!).');
        return;
      }
      state.items = state.items.filter((i) => i.kind !== 'shrine');
      completeQuest(state, 'Torchlight floods the shrine -- the curse breaks like ice. THE CURSE IS BROKEN.');
      endTurn(state);
      break;
    }
    default:
      break;
  }
}

export function randomSeed(rng) {
  return 1 + Math.floor((rng ? rng() : Math.random()) * 999999);
}
