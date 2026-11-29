// Keyboard input for two players on one keyboard, plus menu actions.
// Every controller in the game — human, CPU or screenshot script — speaks the
// same "intent": { left, right, up, down, punch, kick } held this step.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MENU_UP = 4;
export const ACTION_MENU_DOWN = 8;

const P1_KEYS = { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', punch: 'KeyF', kick: 'KeyG' };
const P2_KEYS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', punch: 'KeyK', kick: 'KeyL' };

const EMPTY = { left: false, right: false, up: false, down: false, punch: false, kick: false };

export function emptyIntent() {
  return { ...EMPTY };
}

function readIntent(down, keys) {
  return {
    left: down.has(keys.left),
    right: down.has(keys.right),
    up: down.has(keys.up),
    down: down.has(keys.down),
    punch: down.has(keys.punch),
    kick: down.has(keys.kick),
  };
}

/**
 * Tracks held keys and one-shot actions. Held movement keys also drive the
 * menus, so takeActions reports menu steps on fresh presses only.
 */
export function createInput() {
  const down = new Set();
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (event.code.startsWith('Arrow')) event.preventDefault();
      return;
    }
    down.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyW' || event.code === 'ArrowUp') actions |= ACTION_MENU_UP;
    if (event.code === 'KeyS' || event.code === 'ArrowDown') actions |= ACTION_MENU_DOWN;
  });
  window.addEventListener('keyup', (event) => {
    down.delete(event.code);
  });
  window.addEventListener('blur', () => {
    down.clear();
  });

  return {
    intentP1() {
      return readIntent(down, P1_KEYS);
    },
    intentP2() {
      return readIntent(down, P2_KEYS);
    },
    /** One-shot actions since the last call; reading them clears them. */
    takeActions() {
      const got = actions;
      actions = 0;
      return got;
    },
  };
}
