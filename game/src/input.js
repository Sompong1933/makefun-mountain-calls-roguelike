// Keyboard: one key press, one turn. Arrows and WASD move; everything else
// is a named action. Keys are handled here and nowhere else, so the same
// press always means the same thing on every screen.
import { movePlayer, doAction, newGame, randomSeed } from './main.js';

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

const ACTIONS = {
  Period: 'wait',
  KeyL: 'lure',
  KeyH: 'herb',
  KeyE: 'examine',
  KeyB: 'breakCurse',
  // KeyS is movement (down) while playing, smoke only when the pack holds
  // one and the player is not moving -- see attachInput: S is down, so the
  // smoke key is X instead. Kept here for clarity: X throws smoke.
  KeyX: 'smoke',
};

export function attachInput(getState, redraw) {
  function current() {
    return getState();
  }
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const s = current();
    if (event.code === 'KeyN') {
      const next = newGame(randomSeed());
      Object.assign(s, next);
      s.screen = 'play';
      s.log.push('A new seed, a new mountain. The stone may point elsewhere this time.');
      redraw();
      return;
    }
    if (s.screen === 'over' && (event.code === 'KeyR' || event.code === 'Enter')) {
      const next = newGame(randomSeed());
      Object.assign(s, next);
      s.screen = 'play';
      redraw();
      return;
    }
    if (event.code === 'Enter' && s.screen === 'title') {
      doAction(s, 'Enter');
      redraw();
      return;
    }
    if (s.screen !== 'play') return;
    if (event.code === 'KeyD' && event.shiftKey) {
      // Shift+D drops gear; plain D walks right.
      doAction(s, 'drop');
      redraw();
      return;
    }
    const move = MOVES[event.code];
    if (move) {
      event.preventDefault();
      movePlayer(s, move[0], move[1]);
      redraw();
      return;
    }
    const action = ACTIONS[event.code];
    if (action) {
      doAction(s, action);
      redraw();
    }
  });
  return { current };
}
