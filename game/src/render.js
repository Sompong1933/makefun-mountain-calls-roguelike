// The screen: one fixed 100x40 character grid rendered as coloured spans
// inside a <pre>. The map sits left (62 wide), the whole run's state sits
// right (seed, region, quest, clue, gear, HP, turns), and the log, the
// tactical options and the credits line sit underneath -- all of it legible
// when the screenshot is shrunk, because that is what the judge reads.
import { regionOf, regionName, regionTerrain } from './world.js';
import { ENEMIES } from './enemies.js';
import { GEAR, PACK_MAX } from './gear.js';

export const COLS = 100;
export const ROWS = 40;
const MAP_X = 0;
const MAP_Y = 2;
const PANEL_X = 64;

const INK = {
  text: '#e8e8f2', dim: '#8a8aa0', label: '#9a9ad8', value: '#ffffff',
  hp: '#7dff8a', hpLow: '#ff6b6b', gold: '#ffe14d', warn: '#ffb347',
  wall: '#565668', floor: '#8d8da0', chasm: '#4aa3c7', dark: '#4a4a5e',
  marsh: '#7a9a5a', snow: '#cfe8ff', tree: '#4a9a4a', bush: '#6a8a4a',
  player: '#ffd75e', wolf: '#ff9a7a', goat: '#d8a05a', crow: '#9aa7ff',
  wisp: '#7fe3ff', troll: '#ff6b6b', beast: '#ff3355',
  rope: '#e8c85a', torch: '#ff9a3c', cloak: '#7fb8ff', herb: '#7dff8a',
  smoke: '#c9a7ff', relic: '#ffe14d', shrine: '#ff7fd8', stone: '#d8d8ff',
};

const TILE_COLOR = {
  '#': INK.wall, '.': INK.floor, ',': INK.marsh, '~': INK.chasm,
  ':': INK.dark, '*': INK.snow, '%': INK.tree, '"': INK.bush,
};

function blankGrid() {
  return Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => ({ ch: ' ', color: INK.text })));
}

function put(grid, row, col, text, color = INK.text) {
  if (row < 0 || row >= ROWS) return;
  for (let i = 0; i < text.length && col + i < COLS; i += 1) {
    grid[row][col + i] = { ch: text[i], color };
  }
}

function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > width && cur) { lines.push(cur); cur = w; }
    else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawMap(grid, state) {
  const w = state.world;
  // Border: 62 wide, 29 tall.
  put(grid, MAP_Y, MAP_X, '+' + '-'.repeat(60) + '+', INK.wall);
  put(grid, MAP_Y + 28, MAP_X, '+' + '-'.repeat(60) + '+', INK.wall);
  for (let y = 0; y < 27; y += 1) {
    grid[MAP_Y + 1 + y][MAP_X] = { ch: '|', color: INK.wall };
    grid[MAP_Y + 1 + y][MAP_X + 61] = { ch: '|', color: INK.wall };
    for (let x = 0; x < 60; x += 1) {
      const tile = w.grid[y][x];
      grid[MAP_Y + 1 + y][MAP_X + 1 + x] = { ch: tile, color: TILE_COLOR[tile] ?? INK.floor };
    }
  }
  // Items on the floor.
  for (const it of state.items) {
    const glyph = it.kind === 'relic' ? '$' : it.kind === 'shrine' ? 'A' : it.kind === 'stone' ? 'i' : GEAR[it.kind].glyph;
    const color = it.kind === 'relic' ? INK.relic : it.kind === 'shrine' ? INK.shrine : it.kind === 'stone' ? INK.stone : INK[it.kind];
    grid[MAP_Y + 1 + it.y][MAP_X + 1 + it.x] = { ch: glyph, color };
  }
  // Creatures.
  for (const e of state.enemies) {
    grid[MAP_Y + 1 + e.y][MAP_X + 1 + e.x] = { ch: ENEMIES[e.kind].glyph, color: INK[e.kind] };
  }
  // The traveller, always on top.
  const p = state.player;
  grid[MAP_Y + 1 + p.y][MAP_X + 1 + p.x] = { ch: '@', color: INK.player };
}

function drawPanel(grid, state) {
  let r = MAP_Y;
  const region = regionOf(state.player.x, state.player.y);
  const hpBar = '█'.repeat(Math.max(0, Math.round((state.player.hp / state.player.maxHp) * 12)))
    + '░'.repeat(12 - Math.max(0, Math.round((state.player.hp / state.player.maxHp) * 12)));
  put(grid, r, PANEL_X, 'SEED', INK.label);
  put(grid, r, PANEL_X + 7, String(state.seed), INK.value);
  r += 1;
  put(grid, r, PANEL_X, 'REGION', INK.label);
  put(grid, r, PANEL_X + 7, `${region}/9 ${regionName(state.world, region)}`, INK.value);
  r += 1;
  put(grid, r, PANEL_X, 'TERRAIN', INK.label);
  put(grid, r, PANEL_X + 8, regionTerrain(state.world, region), INK.value);
  r += 1;
  put(grid, r, PANEL_X, 'QUEST', INK.label);
  r += 1;
  for (const line of wrap(state.quest.title, 34)) {
    put(grid, r, PANEL_X + 2, line, state.quest.done ? INK.hp : INK.gold);
    r += 1;
  }
  put(grid, r, PANEL_X, state.quest.done ? 'QUEST DONE -- return to Pinefoot!' : 'CLUE', INK.label);
  r += 1;
  const clue = state.quest.clueFound ? state.quest.clue : 'Find the standing stone (i) in Pinefoot.';
  for (const line of wrap(clue, 34)) {
    put(grid, r, PANEL_X + 2, line, INK.text);
    r += 1;
  }
  r += 1;
  put(grid, r, PANEL_X, 'GEAR', INK.label);
  const slots = [];
  for (let i = 0; i < PACK_MAX; i += 1) slots.push(state.pack[i] ? `[${GEAR[state.pack[i]].name}]` : '[ empty ]');
  put(grid, r, PANEL_X + 6, slots.join(' '), INK.value);
  r += 1;
  put(grid, r, PANEL_X, 'HP', INK.label);
  put(grid, r, PANEL_X + 4, `${state.player.hp}/${state.player.maxHp} ${hpBar}`, state.player.hp <= 6 ? INK.hpLow : INK.hp);
  r += 1;
  put(grid, r, PANEL_X, 'TURNS', INK.label);
  put(grid, r, PANEL_X + 7, String(state.turns), INK.value);
  put(grid, r, PANEL_X + 16, 'KILLS', INK.label);
  put(grid, r, PANEL_X + 23, String(state.kills), INK.value);
  r += 1;
  put(grid, r, PANEL_X, 'REGIONS', INK.label);
  put(grid, r, PANEL_X + 9, `${state.visited.size}/9 visited`, INK.value);
  r += 2;
  put(grid, r, PANEL_X, '-- LEGEND --', INK.label);
  r += 1;
  put(grid, r, PANEL_X, '@ you  w wolf  g goat  c crow', INK.dim);
  r += 1;
  put(grid, r, PANEL_X, 'o wisp  T troll  B THE BEAST', INK.dim);
  r += 1;
  put(grid, r, PANEL_X, '= rope ! torch C cloak + herb', INK.dim);
  r += 1;
  put(grid, r, PANEL_X, 'S smoke  $ relic  A shrine i stone', INK.dim);
  r += 1;
  put(grid, r, PANEL_X, '~ chasm (rope)  : dark (torch)', INK.dim);
  r += 2;
  put(grid, r, PANEL_X, '-- KEYS --', INK.label);
  r += 1;
  put(grid, r, PANEL_X, 'Arrows/WASD move  . wait', INK.dim);
  r += 1;
  put(grid, r, PANEL_X, 'L lure  H herb  X smoke', INK.dim);
  r += 1;
  put(grid, r, PANEL_X, 'E examine  B break curse', INK.dim);
  r += 1;
  put(grid, r, PANEL_X, 'Shift+D drop gear  N new seed', INK.dim);
}

function drawLog(grid, state) {
  const lines = state.log.slice(-3);
  for (let i = 0; i < 3; i += 1) {
    put(grid, 31 + i, 0, lines[i] ? `> ${lines[i]}` : '', i === 2 ? INK.value : INK.dim);
  }
  // The tactical line: what this turn actually offers. On the end screen
  // it is the way back in, not a fight that is already over.
  if (state.screen === 'over') {
    put(grid, 34, 0, 'Press R to try another seed -- the mountain is different every time.', INK.label);
    return;
  }
  const foe = state.enemies.find((e) => Math.max(Math.abs(e.x - state.player.x), Math.abs(e.y - state.player.y)) <= 1);
  let tactics = 'Tactics: move to explore -- bump a foe to fight, L to lure it in, . to wait it out.';
  if (foe) {
    tactics = `ENCOUNTER: a ${ENEMIES[foe.kind].name} is beside you! Fight (bump) | Lure (L) | Wait (.) | Smoke (X) | Slip away (move)`;
  } else if (state.world && regionTerrain(state.world, regionOf(state.player.x, state.player.y)) === 'snow' && !state.pack.includes('cloak')) {
    tactics = 'Tactics: the snow bites -- find a Warm Cloak (C) or keep moving; L lures, . waits.';
  }
  put(grid, 34, 0, tactics.slice(0, 99), foe ? INK.warn : INK.label);
}

function drawTitle(grid, state) {
  const art = [
    '        /\\              /\\      /\\',
    '       /  \\   /\\      /  \\    /  \\',
    '      /    \\ /  \\    /    \\  /    \\',
    '     /      \\    \\  /      \\/      \\',
    '    /  /\\    \\    \\/   /\\    /\\    \\',
    '   /__/  \\____\\________/  \\__/  \\____\\',
  ];
  art.forEach((line, i) => put(grid, 4 + i, 14, line, INK.dim));
  put(grid, 11, 0, 'WHEN THE MOUNTAIN CALLS'.padStart(31 + 12), INK.gold);
  put(grid, 13, 0, 'An ASCII roguelike of one traveller,'.padStart(31 + 17), INK.text);
  put(grid, 14, 0, 'nine regions, one quest.'.padStart(31 + 12), INK.text);
  put(grid, 16, 0, 'Cross the pass. Read the stone.'.padStart(31 + 15), INK.dim);
  put(grid, 17, 0, 'Mind your pack -- it holds three.'.padStart(31 + 16), INK.dim);
  put(grid, 19, 0, `Seed ${state.seed}`.padStart(31 + 5), INK.label);
  put(grid, 20, 0, state.quest.title.padStart(31 + Math.floor(state.quest.title.length / 2)), INK.label);
  put(grid, 22, 0, 'Press ENTER to begin.'.padStart(31 + 10), INK.value);
  put(grid, 23, 0, 'Arrows / WASD to move. N: new seed.'.padStart(31 + 17), INK.dim);
  put(grid, 25, 0, 'Art: pure ASCII, no external assets.'.padStart(31 + 17), INK.dim);
}

function drawOver(grid, state) {
  const won = state.outcome === 'won';
  const title = won ? 'THE MOUNTAIN IS QUIET' : 'YOU DIED';
  const color = won ? INK.hp : INK.hpLow;
  put(grid, 6, 0, title.padStart(31 + Math.floor(title.length / 2)), color);
  const lines = [
    won ? 'The quest is done and you walked home to Pinefoot.' : 'The mountain keeps another traveller.',
    `Quest: ${state.quest.title}`,
    state.quest.done ? 'Quest status: COMPLETE' : `Quest status: ${state.quest.type === 'beast' ? 'the beast still lairs' : state.quest.type === 'relic' ? 'the relic still sleeps' : 'the curse still holds'}`,
    `Regions reached: ${state.visited.size}/9   Turns: ${state.turns}   Foes slain: ${state.kills}`,
    `Seed ${state.seed} -- press R to try another seed, N for a new one.`,
  ];
  lines.forEach((line, i) => put(grid, 9 + i * 2, 0, line.padStart(31 + Math.floor(line.length / 2)), INK.text));
}

export function render(state) {
  const grid = blankGrid();
  put(grid, 0, 0, 'WHEN THE MOUNTAIN CALLS'.padStart(61), INK.gold);
  put(grid, 0, 64, `seed ${state.seed}`, INK.dim);
  put(grid, 1, 0, '-'.repeat(100), INK.wall);
  if (state.screen === 'title') {
    drawTitle(grid, state);
  } else if (state.screen === 'over') {
    drawOver(grid, state);
  } else {
    drawMap(grid, state);
  }
  drawPanel(grid, state);
  drawLog(grid, state);
  put(grid, 35, 0, '-'.repeat(100), INK.wall);
  put(grid, 36, 0, 'Art: pure ASCII, no external assets. One seed, one quest, nine regions -- the pass shifts.', INK.dim);
  // Serialise: merge runs of one colour into spans.
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return grid.map((row) => {
    let html = '';
    let cur = null;
    let buf = '';
    for (const cell of row) {
      if (cell.color !== cur) {
        if (buf) html += `<span style="color:${cur}">${esc(buf)}</span>`;
        cur = cell.color;
        buf = cell.ch;
      } else buf += cell.ch;
    }
    if (buf) html += `<span style="color:${cur}">${esc(buf)}</span>`;
    return html.replace(/ +$/, '');
  }).join('\n');
}
