// Rooftop Rumble — every tuning number in one place.
// The arena is a fixed 1280x720 logical field; the renderer scales it to the
// window, so no rule below depends on the screen a player happens to have.

/** The simulation's fixed step, in seconds: 60 updates a second at any refresh rate. */
export const STEP = 1 / 60;

export const FIELD = {
  width: 1280,
  height: 720,
  /** Y of the rooftop floor the fighters stand on. */
  groundY: 632,
  /** Fighters may not walk past the roof edges. */
  minX: 70,
  maxX: 1210,
};

export const MATCH = {
  health: 100,
  roundSeconds: 60,
  /** Round wins needed to take the match (best of three). */
  winsNeeded: 2,
  introSeconds: 1.6,
  endSeconds: 2.4,
};

/** Gravity and jump strength, shared by both fighters. */
export const PHYSICS = { gravity: 2500, jumpVelocity: -920 };

/**
 * The two fighters. Kira is quick and light: shorter startup, longer reach on
 * the kick, less damage. Boro is a wall: slower, shorter steps, heavy hands.
 * Moves are frames at 60 fps: startup (wind-up), active (can hit), recovery
 * (open to punishment). Reach is measured from the fighter's centre.
 */
export const FIGHTERS = [
  {
    id: 'kira',
    name: 'KIRA',
    title: 'the Storm Dancer',
    walkSpeed: 335,
    bodyWidth: 46,
    height: 158,
    colors: {
      main: '#e8402f', dark: '#9c2318', light: '#ff8a5c',
      skin: '#f2b98a', accent: '#ffd23e', hair: '#2b1a12',
    },
    moves: {
      punch: { startup: 5, active: 5, recovery: 10, reach: 74, damage: 5, hitstun: 13, blockstun: 8, pushback: 150, hitstop: 4 },
      kick: { startup: 11, active: 6, recovery: 17, reach: 102, damage: 9, hitstun: 17, blockstun: 11, pushback: 230, hitstop: 6 },
    },
  },
  {
    id: 'boro',
    name: 'BORO',
    title: 'the Rooftop Wall',
    walkSpeed: 272,
    bodyWidth: 58,
    height: 168,
    colors: {
      main: '#2470c9', dark: '#144a8a', light: '#5fb2ff',
      skin: '#c98a5a', accent: '#37e0b0', hair: '#101418',
    },
    moves: {
      punch: { startup: 7, active: 5, recovery: 13, reach: 78, damage: 7, hitstun: 15, blockstun: 9, pushback: 190, hitstop: 5 },
      kick: { startup: 14, active: 6, recovery: 21, reach: 100, damage: 12, hitstun: 20, blockstun: 13, pushback: 280, hitstop: 7 },
    },
  },
];

/** Fraction of a blocked hit's damage that still chips through the guard. */
export const CHIP_FRACTION = 0.12;

/** Stage colours: a dusk sky over a neon-lit rooftop. */
export const PALETTE = {
  skyTop: '#241543',
  skyMid: '#5a2a6e',
  skyLow: '#c65a3a',
  sun: '#ffb35c',
  farCity: '#2c1e4d',
  nearCity: '#1c1233',
  windowLit: '#ffd98a',
  roof: '#241b38',
  roofEdge: '#3a2a5c',
  neon: '#ff4d7e',
  neonAlt: '#37e0ff',
  text: '#fff6ea',
  muted: '#c9b8e8',
  barBack: '#120c22',
  barKira: '#ff5a3c',
  barBoro: '#3fa9ff',
  barGhost: '#ffe9b0',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
