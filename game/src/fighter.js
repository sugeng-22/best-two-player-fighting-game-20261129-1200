// One fighter: physics, the state machine (idle / walk / crouch / attack /
// hitstun / blockstun / ko) and hit resolution. A fighter is driven by an
// intent { left, right, up, down, punch, kick } — from a keyboard, the CPU
// or a script — and reports what happened as events for sound and effects.
import { CHIP_FRACTION, FIELD, MATCH, PHYSICS } from './config.js';

export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    health: MATCH.health,
    state: 'idle',
    stateT: 0,
    stunFor: 0,
    move: null,
    moveName: '',
    moveHitDone: false,
    swung: false,
    intent: { left: false, right: false, up: false, down: false, punch: false, kick: false },
    prevPunch: false,
    prevKick: false,
    walkPhase: 0,
    /** The health the HUD ghost bar is still draining toward. */
    ghostHealth: MATCH.health,
  };
}

export function resetFighter(f, x, facing) {
  f.x = x;
  f.y = FIELD.groundY;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.health = MATCH.health;
  f.ghostHealth = MATCH.health;
  f.state = 'idle';
  f.stateT = 0;
  f.move = null;
  f.moveName = '';
  f.moveHitDone = false;
  f.swung = false;
}

export function isAirborne(f) {
  return f.y < FIELD.groundY - 0.5;
}

/** Holding away from the opponent while free and grounded is a block. */
export function isBlocking(f, foe) {
  if (isAirborne(f) || f.state === 'attack' || f.state === 'hitstun' || f.state === 'ko') return false;
  return f.facing === 1 ? f.intent.left && !f.intent.right : f.intent.right && !f.intent.left;
}

/** Where a move is in its life: 'startup' | 'active' | 'recovery', plus 0..1 through it. */
export function attackPhase(f) {
  if (f.state !== 'attack' || !f.move) return null;
  const m = f.move;
  const t = f.stateT;
  if (t < m.startup) return { name: f.moveName, phase: 'startup', t: t / m.startup };
  if (t < m.startup + m.active) return { name: f.moveName, phase: 'active', t: (t - m.startup) / m.active };
  return { name: f.moveName, phase: 'recovery', t: (t - m.startup - m.active) / m.recovery };
}

function startMove(f, name, events) {
  f.state = 'attack';
  f.stateT = 0;
  f.moveName = name;
  f.move = f.def.moves[name];
  f.moveHitDone = false;
  f.swung = false;
  f.vx = 0;
}

function tryHit(f, foe, events) {
  const m = f.move;
  const front = f.x + f.facing * (f.def.bodyWidth / 2);
  const tip = front + f.facing * m.reach;
  const lo = Math.min(front, tip);
  const hi = Math.max(front, tip);
  const foeLo = foe.x - foe.def.bodyWidth / 2;
  const foeHi = foe.x + foe.def.bodyWidth / 2;
  if (hi < foeLo || lo > foeHi) return;
  if (Math.abs(foe.y - f.y) > 130) return; // a jumping opponent sails over it
  f.moveHitDone = true;
  const blocked = isBlocking(foe, f);
  const damage = blocked ? Math.max(1, Math.round(m.damage * CHIP_FRACTION)) : m.damage;
  foe.health = Math.max(0, foe.health - damage);
  foe.stateT = 0;
  foe.stunFor = blocked ? m.blockstun : m.hitstun;
  foe.vx = f.facing * m.pushback * (blocked ? 0.65 : 1);
  const contact = {
    x: foe.x - f.facing * (foe.def.bodyWidth / 2),
    y: foe.y - foe.def.height * 0.62,
  };
  if (foe.health <= 0) {
    foe.state = 'ko';
    foe.vy = -360;
    foe.vx = f.facing * 280;
    events.push({ type: 'ko', attacker: f, defender: foe, at: contact, damage });
  } else {
    foe.state = blocked ? 'blockstun' : 'hitstun';
    // A heavy clean hit pops the defender off their feet for a beat.
    if (!blocked && m.damage >= 9) foe.vy = -170;
    events.push({ type: blocked ? 'blocked' : 'hit', attacker: f, defender: foe, at: contact, damage, hitstop: m.hitstop, heavy: m.damage >= 9 });
  }
}

/**
 * Advance one fighter one fixed step. `events` collects what happened
 * ({ type: 'swing' | 'whiff' | 'hit' | 'blocked' | 'ko' | 'jump', ... }).
 */
export function stepFighter(f, foe, events) {
  f.stateT += 1;
  const intent = f.intent;
  const grounded = !isAirborne(f);

  if (f.state === 'ko') {
    applyPhysics(f);
    return;
  }

  if (f.state === 'hitstun' || f.state === 'blockstun') {
    f.vx *= grounded ? 0.82 : 0.98;
    applyPhysics(f);
    if (f.stateT >= f.stunFor && grounded) {
      f.state = 'idle';
      f.stateT = 0;
      f.vx = 0;
    }
    return;
  }

  if (f.state === 'attack') {
    const m = f.move;
    const total = m.startup + m.active + m.recovery;
    if (!f.swung && f.stateT >= m.startup) {
      f.swung = true;
      events.push({ type: 'swing', fighter: f, move: f.moveName });
    }
    if (f.stateT >= m.startup && f.stateT < m.startup + m.active && !f.moveHitDone) {
      tryHit(f, foe, events);
    }
    if (f.stateT === m.startup + m.active && !f.moveHitDone) {
      events.push({ type: 'whiff', fighter: f, move: f.moveName });
    }
    f.vx = 0;
    applyPhysics(f);
    if (f.stateT >= total) {
      f.state = 'idle';
      f.stateT = 0;
      f.move = null;
    }
    return;
  }

  // Free to act. Face the opponent whenever both feet are down.
  if (grounded) f.facing = foe.x >= f.x ? 1 : -1;

  const punchPressed = intent.punch && !f.prevPunch;
  const kickPressed = intent.kick && !f.prevKick;
  f.prevPunch = intent.punch;
  f.prevKick = intent.kick;

  if (!grounded) {
    applyPhysics(f);
    return;
  }

  if (intent.down) {
    f.state = 'crouch';
    f.vx = 0;
    applyPhysics(f);
    return;
  }

  if (punchPressed) {
    startMove(f, 'punch', events);
    applyPhysics(f);
    return;
  }
  if (kickPressed) {
    startMove(f, 'kick', events);
    applyPhysics(f);
    return;
  }

  if (intent.up) {
    f.vy = PHYSICS.jumpVelocity;
    const dir = (intent.right ? 1 : 0) - (intent.left ? 1 : 0);
    f.vx = dir * f.def.walkSpeed * 0.92;
    f.state = 'idle';
    events.push({ type: 'jump', fighter: f });
    applyPhysics(f);
    return;
  }

  const dir = (intent.right ? 1 : 0) - (intent.left ? 1 : 0);
  f.vx = dir * f.def.walkSpeed;
  f.state = dir === 0 ? 'idle' : 'walk';
  if (dir !== 0) f.walkPhase += 0.16;
  applyPhysics(f);
}

function applyPhysics(f) {
  if (isAirborne(f) || f.vy < 0) {
    f.vy += PHYSICS.gravity / 60;
    f.y += f.vy / 60;
    if (f.y >= FIELD.groundY) {
      f.y = FIELD.groundY;
      f.vy = 0;
    }
  }
  f.x += f.vx / 60;
  if (f.x < FIELD.minX) f.x = FIELD.minX;
  if (f.x > FIELD.maxX) f.x = FIELD.maxX;
}

/** Bodies may not overlap: push two grounded fighters apart, half each. */
export function separate(a, b) {
  if (a.state === 'ko' || b.state === 'ko') return;
  if (Math.abs(a.y - b.y) > 90) return;
  const minGap = (a.def.bodyWidth + b.def.bodyWidth) / 2 + 8;
  const gap = b.x - a.x;
  if (Math.abs(gap) >= minGap) return;
  const push = (minGap - Math.abs(gap)) / 2 * (gap >= 0 ? 1 : -1);
  a.x -= push;
  b.x += push;
  if (a.x < FIELD.minX) { b.x += FIELD.minX - a.x; a.x = FIELD.minX; }
  if (b.x > FIELD.maxX) { a.x -= b.x - FIELD.maxX; b.x = FIELD.maxX; }
  if (b.x < FIELD.minX) { a.x += FIELD.minX - b.x; b.x = FIELD.minX; }
  if (a.x > FIELD.maxX) { b.x -= a.x - FIELD.maxX; a.x = FIELD.maxX; }
}
