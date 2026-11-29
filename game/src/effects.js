// Juice: hit sparks, block flashes, floating damage numbers and screen shake.
// Everything is drawn in world space by render.js; this file only simulates.
import { FIELD } from './config.js';

const MAX_PARTICLES = 260;

export function createEffects() {
  return {
    particles: [],
    texts: [],
    shake: 0,
    shakeX: 0,
    shakeY: 0,
    flash: 0,
  };
}

function spawn(fx, p) {
  if (fx.particles.length < MAX_PARTICLES) fx.particles.push(p);
}

/** A starburst of sparks where a blow landed. `color` tints them. */
export function burstHit(fx, x, y, color, heavy) {
  const count = heavy ? 22 : 13;
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * (heavy ? 520 : 340);
    spawn(fx, {
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.28 + Math.random() * 0.3,
      age: 0,
      size: 2 + Math.random() * (heavy ? 5 : 3.5),
      color: Math.random() < 0.3 ? '#ffffff' : color,
      gravity: 900,
      ring: false,
    });
  }
  spawn(fx, { x, y, vx: 0, vy: 0, life: 0.18, age: 0, size: heavy ? 46 : 30, color, gravity: 0, ring: true });
  fx.shake = Math.min(16, fx.shake + (heavy ? 11 : 6));
  fx.flash = Math.min(0.35, fx.flash + (heavy ? 0.22 : 0.12));
}

/** A tight blue-white flash where a guard absorbed the blow. */
export function burstBlock(fx, x, y) {
  for (let i = 0; i < 9; i += 1) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const speed = 140 + Math.random() * 260;
    spawn(fx, {
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.2 + Math.random() * 0.18,
      age: 0,
      size: 2 + Math.random() * 3,
      color: Math.random() < 0.4 ? '#ffffff' : '#7ee7ff',
      gravity: 500,
      ring: false,
    });
  }
  spawn(fx, { x, y, vx: 0, vy: 0, life: 0.14, age: 0, size: 26, color: '#7ee7ff', gravity: 0, ring: true });
  fx.shake = Math.min(10, fx.shake + 3);
}

/** Dust at a fighter's feet when they land or get launched. */
export function burstDust(fx, x) {
  for (let i = 0; i < 8; i += 1) {
    spawn(fx, {
      x: x + (Math.random() - 0.5) * 44,
      y: FIELD.groundY - 2,
      vx: (Math.random() - 0.5) * 160,
      vy: -30 - Math.random() * 70,
      life: 0.35 + Math.random() * 0.25,
      age: 0,
      size: 3 + Math.random() * 5,
      color: '#8d7fb8',
      gravity: -60,
      ring: false,
    });
  }
}

export function addDamageText(fx, x, y, text, color) {
  fx.texts.push({ x, y, text, color, age: 0, life: 0.8 });
}

export function stepEffects(fx, dt) {
  for (const p of fx.particles) {
    p.age += dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  fx.particles = fx.particles.filter((p) => p.age < p.life);
  for (const t of fx.texts) {
    t.age += dt;
    t.y -= 44 * dt;
  }
  fx.texts = fx.texts.filter((t) => t.age < t.life);
  fx.shake *= Math.pow(0.0001, dt); // fast decay
  if (fx.shake < 0.05) fx.shake = 0;
  fx.shakeX = (Math.random() * 2 - 1) * fx.shake;
  fx.shakeY = (Math.random() * 2 - 1) * fx.shake * 0.7;
  fx.flash = Math.max(0, fx.flash - dt * 1.8);
}
