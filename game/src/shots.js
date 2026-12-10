// Screenshot scenes (?shot=cover|encounter|return|end). Each one stages a
// real game state with the game's own functions -- a real walk to the stone
// for the cover, real creatures placed on real floor for the encounter, a
// real landslide for the return, a real death for the end -- and then the
// normal renderer draws it. The same seed always gives the same frame.
import { newGame, movePlayer, doAction, endTurn } from './main.js';
import { regionBounds, randomOpenTile, shiftPass } from './world.js';
import { spawnEnemy } from './enemies.js';
import { int } from './random.js';

function walkableTile(state, x, y) {
  if (x < 0 || y < 0 || x >= 60 || y >= 27) return false;
  const tile = state.world.grid[y][x];
  return tile === '.' || tile === ',' || tile === ':';
}

// Breadth-first path from the player to (tx, ty) over walkable floor.
function findPath(state, tx, ty) {
  const start = { x: state.player.x, y: state.player.y };
  const prev = new Map();
  const key = (x, y) => `${x},${y}`;
  const queue = [start];
  prev.set(key(start.x, start.y), null);
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === tx && cur.y === ty) {
      const path = [];
      let node = cur;
      while (node && !(node.x === start.x && node.y === start.y)) {
        path.unshift(node);
        node = prev.get(key(node.x, node.y));
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!walkableTile(state, nx, ny)) continue;
      if (state.enemies.some((e) => e.x === nx && e.y === ny)) continue;
      if (prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

function walkPath(state, path) {
  if (!path) return;
  for (const step of path) {
    if (state.screen !== 'play') break;
    movePlayer(state, step.x - state.player.x, step.y - state.player.y);
  }
}

// A clear patch of floor in a region, big enough to stage an encounter on.
function clearPatch(state, regionId) {
  const b = regionBounds(regionId);
  for (let y = b.y0 + 1; y <= b.y1 - 3; y += 1) {
    for (let x = b.x0 + 1; x <= b.x1 - 3; x += 1) {
      let ok = true;
      for (let dy = 0; dy < 3 && ok; dy += 1) {
        for (let dx = 0; dx < 3 && ok; dx += 1) {
          if (!walkableTile(state, x + dx, y + dy)) ok = false;
        }
      }
      if (ok) return { x, y };
    }
  }
  return { x: b.x0 + 2, y: b.y0 + 2 };
}

function freshPlaying(seed) {
  const state = newGame(seed);
  state.screen = 'play';
  return state;
}

export function stageShot(name, seed) {
  if (name === 'encounter') {
    const state = freshPlaying(seed);
    const patch = clearPatch(state, 2);
    state.player.x = patch.x + 1;
    state.player.y = patch.y + 1;
    state.enemies = state.enemies.filter((e) => !(Math.abs(e.x - state.player.x) <= 4 && Math.abs(e.y - state.player.y) <= 4));
    state.enemies.push(spawnEnemy('wolf', patch.x + 2, patch.y + 1));
    state.enemies.push(spawnEnemy('goat', patch.x + 1, patch.y - 1 >= 0 ? patch.y : patch.y + 2));
    state.enemies.push(spawnEnemy('wisp', patch.x, patch.y + 1));
    state.pack = ['rope', 'herb'];
    state.turns = 12;
    state.kills = 1;
    state.visited = new Set([1, 2]);
    state.quest.clueFound = true;
    state.log.push('A wolf pads out of the pines, a goat lowers its head, a wisp glints beyond them.');
    state.log.push('ENCOUNTER: fight, lure, wait, smoke -- or slip away. Your pack holds three at most.');
    return state;
  }
  if (name === 'return') {
    const state = freshPlaying(seed);
    // The quest is done and the pass has already shifted behind the player.
    state.quest.done = true;
    state.shifted = true;
    state.log.push('You lift the Sun Relic -- it is warm as a coal. THE RELIC IS YOURS.');
    state.log.push(shiftPass(state.world, state.rng));
    state.log.push('Hooves and wings stir in the distance -- the creatures have moved.');
    state.log.push('Quest done. Return to Pinefoot (region 1) to finish the run.');
    const p = clearPatch(state, state.quest.targetRegion);
    state.player.x = p.x + 1;
    state.player.y = p.y + 1;
    state.enemies = state.enemies.filter((e) => !(Math.abs(e.x - state.player.x) <= 3 && Math.abs(e.y - state.player.y) <= 3));
    state.pack = ['rope', 'torch'];
    state.turns = 87;
    state.kills = 5;
    state.visited = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    state.quest.clueFound = true;
    return state;
  }
  if (name === 'end') {
    const state = freshPlaying(seed);
    const patch = clearPatch(state, 3);
    state.player.x = patch.x + 1;
    state.player.y = patch.y + 1;
    state.player.hp = 1;
    state.turns = 64;
    state.kills = 2;
    state.visited = new Set([1, 2, 3]);
    state.quest.clueFound = true;
    state.enemies = state.enemies.filter((e) => !(Math.abs(e.x - state.player.x) <= 4 && Math.abs(e.y - state.player.y) <= 4));
    const wolf = spawnEnemy('wolf', patch.x + 2, patch.y + 1);
    state.enemies.push(wolf);
    // A real death: swing at the wolf, and the wolf answers.
    movePlayer(state, 1, 0);
    if (state.screen === 'play') endTurn(state);
    state.log.push('The mountain keeps another traveller.');
    return state;
  }
  // Cover: walk to the standing stone for real, read it, then take a herb.
  // The herb is staged onto safe Pinefoot ground first, so the short walk
  // the cover shows cannot wander into a goat and die on camera.
  const state = freshPlaying(seed);
  const stone = state.stone;
  const herb = state.items.find((i) => i.kind === 'herb');
  if (herb) {
    const near = randomOpenTile(state.world, 1, state.rng, [{ x: stone.x, y: stone.y }]);
    herb.x = near.x;
    herb.y = near.y;
  }
  walkPath(state, findPath(state, stone.x, stone.y));
  if (state.screen === 'play') doAction(state, 'examine');
  if (herb && state.screen === 'play') walkPath(state, findPath(state, herb.x, herb.y));
  return state;
}
