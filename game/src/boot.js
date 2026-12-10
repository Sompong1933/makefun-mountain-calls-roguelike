// Boot: read the seed and the screenshot scene from the URL, build the
// game, draw it, and wire the keyboard in. ?seed=7319 picks a mountain;
// ?shot=cover|encounter|return|end stages one of the four screenshot scenes
// from the real game. No network, no storage, no timers -- just the game.
import { newGame, randomSeed } from './main.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isInteger(seedParam) && seedParam > 0 ? seedParam : 7319;
const shot = params.get('shot');

let state = shot ? stageShot(shot, seed) : newGame(seed);
if (!shot) state.screen = 'title';

const screen = document.getElementById('screen');
const status = document.getElementById('status');

function redraw() {
  screen.innerHTML = render(state);
  const region = state.screen === 'play' ? `Region ${Math.floor(state.player.y / 9) * 3 + Math.floor(state.player.x / 20) + 1} of 9` : state.screen;
  status.textContent = `When the Mountain Calls, seed ${state.seed}, ${region}, HP ${state.player.hp} of ${state.player.maxHp}, turn ${state.turns}. ${state.quest.title}.`;
  window.__shotReady = true;
}

attachInput(() => state, redraw);
redraw();

// Handle for playtests and the screenshot tool: the live state, plus a way
// to start a fresh mountain without touching the keyboard.
window.__mountain = {
  get state() { return state; },
  newGame(nextSeed) {
    state = newGame(nextSeed ?? randomSeed());
    state.screen = 'play';
    redraw();
    return state;
  },
};
