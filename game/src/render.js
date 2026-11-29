// Everything the player sees: the dusk rooftop stage, the two fighters drawn
// procedurally from their state (walk cycles, extended limbs on attacks, a
// fallen body on KO), the HUD, banners, and the title / victory / pause
// screens. Fighters are drawn facing +x and flipped by their facing, so one
// drawing routine serves both.
import { FIELD, FONT, MATCH, PALETTE } from './config.js';
import { attackPhase, isAirborne } from './fighter.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

// A fixed skyline, generated once from a seeded run so it never flickers.
function skyline(seed, count, minW, maxW, minH, maxH, base) {
  let s = seed;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const buildings = [];
  let x = -20;
  while (x < FIELD.width + 40 && buildings.length < count) {
    const w = minW + rnd() * (maxW - minW);
    const h = minH + rnd() * (maxH - minH);
    const windows = [];
    for (let wy = base - h + 14; wy < base - 18; wy += 22) {
      for (let wx = x + 8; wx < x + w - 10; wx += 18) {
        if (rnd() < 0.36) windows.push([wx, wy]);
      }
    }
    buildings.push({ x, w, h, windows });
    x += w + 4 + rnd() * 14;
  }
  return buildings;
}
const FAR_CITY = skyline(1234567, 40, 60, 120, 120, 300, FIELD.groundY);
const NEAR_CITY = skyline(7654321, 30, 80, 160, 60, 190, FIELD.groundY);

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let ox = 0;
  let oy = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ox = (canvas.width - FIELD.width * scale) / 2;
    oy = (canvas.height - FIELD.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(view) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d0919';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    const m = view.match;
    ctx.save();
    ctx.translate(m.fx.shakeX, m.fx.shakeY);
    drawStage(m.time);
    drawFighter(m.fighters[0], m.time);
    drawFighter(m.fighters[1], m.time);
    drawEffects(m);
    ctx.restore();
    if (view.screen !== SCREEN_TITLE) drawHUD(m);
    if (view.screen === SCREEN_TITLE) drawTitle(view);
    else if (m.phase !== 'matchover') drawBanner(m);
    if (m.phase === 'matchover' && view.screen === SCREEN_PLAY) drawVictory(view);
    if (view.screen === SCREEN_PAUSED) drawPaused();
    if (m.fx.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(m.fx.flash * 0.55).toFixed(3)})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function drawStage(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(-24, -24, FIELD.width + 48, FIELD.groundY + 24);

    // The setting sun, low between the towers.
    ctx.fillStyle = PALETTE.sun;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(952, FIELD.groundY - 168, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    for (const layer of [FAR_CITY, NEAR_CITY]) {
      ctx.fillStyle = layer === FAR_CITY ? PALETTE.farCity : PALETTE.nearCity;
      for (const b of layer) ctx.fillRect(b.x, FIELD.groundY - b.h, b.w, b.h);
      ctx.fillStyle = PALETTE.windowLit;
      ctx.globalAlpha = layer === FAR_CITY ? 0.5 : 0.85;
      for (const b of layer) for (const [wx, wy] of b.windows) ctx.fillRect(wx, wy, 7, 10);
      ctx.globalAlpha = 1;
    }

    // Rooftop: a water tower silhouette and the neon sign behind the fight.
    ctx.fillStyle = PALETTE.nearCity;
    ctx.fillRect(96, FIELD.groundY - 246, 108, 130);
    ctx.beginPath();
    ctx.moveTo(84, FIELD.groundY - 246);
    ctx.lineTo(216, FIELD.groundY - 246);
    ctx.lineTo(150, FIELD.groundY - 292);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(112, FIELD.groundY - 116, 12, 116);
    ctx.fillRect(176, FIELD.groundY - 116, 12, 116);

    ctx.save();
    ctx.font = `900 44px ${FONT}`;
    ctx.textAlign = 'center';
    const glow = 0.72 + Math.sin(time * 2.3) * 0.1 + (Math.sin(time * 31) > 0.97 ? -0.3 : 0);
    ctx.shadowColor = PALETTE.neon;
    ctx.shadowBlur = 26 * glow;
    ctx.fillStyle = '#ffd7e6';
    ctx.globalAlpha = 0.92;
    ctx.fillText('RUMBLE', 640, FIELD.groundY - 396);
    ctx.restore();

    // String lights across the back of the roof.
    ctx.strokeStyle = 'rgba(20,10,36,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(330, FIELD.groundY - 356);
    ctx.quadraticCurveTo(640, FIELD.groundY - 292, 950, FIELD.groundY - 356);
    ctx.stroke();
    for (let i = 0; i <= 12; i += 1) {
      const t = i / 12;
      const x = (1 - t) * (1 - t) * 330 + 2 * (1 - t) * t * 640 + t * t * 950;
      const y = (1 - t) * (1 - t) * (FIELD.groundY - 356) + 2 * (1 - t) * t * (FIELD.groundY - 292) + t * t * (FIELD.groundY - 356);
      ctx.fillStyle = i % 2 ? PALETTE.neonAlt : PALETTE.sun;
      ctx.globalAlpha = 0.75 + Math.sin(time * 3 + i) * 0.25;
      ctx.beginPath();
      ctx.arc(x, y + 5, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // The roof floor itself, with its front edge catching the neon.
    ctx.fillStyle = PALETTE.roof;
    ctx.fillRect(-24, FIELD.groundY, FIELD.width + 48, FIELD.height - FIELD.groundY + 24);
    ctx.fillStyle = PALETTE.roofEdge;
    ctx.fillRect(-24, FIELD.groundY, FIELD.width + 48, 7);
    ctx.strokeStyle = 'rgba(255,77,126,0.20)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-24, FIELD.groundY + 26);
    ctx.lineTo(FIELD.width + 24, FIELD.groundY + 26);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    for (let x = 40; x < FIELD.width; x += 118) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.groundY + 10);
      ctx.lineTo(x - 18, FIELD.height);
      ctx.stroke();
    }
  }

  function drawFighter(f, time) {
    const c = f.def.colors;
    const H = f.def.height;
    // Ground shadow, shrinking as the fighter leaves the floor.
    const air = Math.max(0, FIELD.groundY - f.y);
    const shScale = Math.max(0.35, 1 - air / 520);
    ctx.fillStyle = 'rgba(5,2,14,0.4)';
    ctx.beginPath();
    ctx.ellipse(f.x, FIELD.groundY + 12, f.def.bodyWidth * shScale, 8 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (f.state === 'ko') {
      drawFallen(f, time);
      return;
    }

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing, 1);

    const crouch = f.state === 'crouch' ? 30 : f.state === 'blockstun' ? 7 : 0;
    const legLen = H * 0.44 - crouch * 0.45;
    const hipY = -legLen;
    const torsoLen = H * 0.35 - crouch * 0.35;
    const shoulderY = hipY - torsoLen;
    const headR = 15 + H * 0.012;
    const breathe = f.state === 'idle' ? Math.sin(time * 2.4 + f.x * 0.1) * 1.6 : 0;
    const atk = attackPhase(f);

    // Feet: walk cycle, tucked in the air, planted otherwise.
    let frontFoot = { x: 17, y: 0 };
    let backFoot = { x: -17, y: 0 };
    if (f.state === 'walk') {
      const p = f.walkPhase;
      frontFoot = { x: Math.sin(p) * 21, y: -Math.max(0, Math.cos(p)) * 9 };
      backFoot = { x: -Math.sin(p) * 21, y: -Math.max(0, -Math.cos(p)) * 9 };
    } else if (isAirborne(f)) {
      frontFoot = { x: 15, y: -30 };
      backFoot = { x: -11, y: -40 };
    } else if (f.state === 'crouch') {
      frontFoot = { x: 24, y: 0 };
      backFoot = { x: -24, y: 0 };
    }

    // A kick replaces the front foot with the striking leg.
    let kickExt = 0;
    if (atk && atk.name === 'kick') {
      kickExt = atk.phase === 'startup' ? atk.t * 0.35 : atk.phase === 'active' ? 1 : 1 - atk.t;
      frontFoot = {
        x: 17 + kickExt * (f.def.moves.kick.reach * 0.78 - 17),
        y: -kickExt * legLen * 0.72,
      };
    }

    ctx.lineCap = 'round';
    // Back leg, then front leg: hip -> knee -> foot, in the trouser colour.
    for (const [foot, shade] of [[backFoot, c.dark], [frontFoot, c.dark]]) {
      const knee = { x: (foot.x) * 0.45 + 5, y: (hipY + foot.y) / 2 + 3 };
      ctx.strokeStyle = shade;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(0, hipY);
      ctx.lineTo(knee.x, knee.y);
      ctx.lineTo(foot.x, foot.y - 2);
      ctx.stroke();
      ctx.fillStyle = '#17102a';
      ctx.fillRect(foot.x - 4, foot.y - 6, 17, 7);
    }

    // Torso, leaning with the action.
    let lean = 0.05 + breathe * 0.004;
    if (f.state === 'walk') lean = 0.13;
    if (f.state === 'hitstun') lean = -0.3;
    if (atk && atk.name === 'punch') lean = 0.2;
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(lean);
    const shW = f.def.bodyWidth * 0.98;
    const hipW = f.def.bodyWidth * 0.6;
    ctx.fillStyle = c.main;
    ctx.beginPath();
    ctx.moveTo(-hipW / 2, 0);
    ctx.lineTo(hipW / 2, 0);
    ctx.lineTo(shW / 2, -torsoLen);
    ctx.lineTo(-shW / 2, -torsoLen);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.light;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(shW / 2 - 7, -torsoLen, 5, torsoLen * 0.8);
    ctx.globalAlpha = 1;
    // Belt.
    ctx.fillStyle = c.accent;
    ctx.fillRect(-hipW / 2 - 1, -6, hipW + 2, 7);
    // Boro's shoulder pads give him the wider silhouette.
    if (f.def.id === 'boro') {
      ctx.fillStyle = c.dark;
      ctx.beginPath();
      ctx.arc(-shW / 2 + 2, -torsoLen + 3, 11, 0, Math.PI * 2);
      ctx.arc(shW / 2 - 2, -torsoLen + 3, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const shoulder = { x: lean * 20, y: shoulderY + breathe * 0.4 };
    // Kira's scarf streams behind her.
    if (f.def.id === 'kira') {
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(shoulder.x - 4, shoulder.y + 8);
      ctx.quadraticCurveTo(-26, shoulder.y + 12 + Math.sin(time * 6) * 5, -40, shoulder.y + 20 + Math.sin(time * 6 + 1) * 7);
      ctx.stroke();
    }

    // Back arm on guard, tucked at the chin.
    drawArm(f, shoulder, { x: 8, y: shoulder.y + 20 }, { x: 20, y: shoulder.y + 8 }, c);

    // Head: skin, hair, one eye that reads at a glance.
    const head = { x: shoulder.x + 3, y: shoulder.y - headR - 3 };
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.arc(head.x, head.y, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.hair;
    if (f.def.id === 'kira') {
      ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const bx = head.x - headR + i * (headR * 0.5);
        ctx.moveTo(bx, head.y - headR * 0.55);
        ctx.lineTo(bx + 4, head.y - headR - 7 - (i % 2) * 3);
        ctx.lineTo(bx + 9, head.y - headR * 0.55);
      }
      ctx.fill();
      ctx.fillStyle = c.main;
      ctx.fillRect(head.x - headR, head.y - headR * 0.52, headR * 2, 6);
    } else {
      ctx.fillRect(head.x - headR, head.y - headR - 2, headR * 2, headR * 0.72);
      ctx.beginPath();
      ctx.arc(head.x + 3, head.y + headR * 0.45, headR * 0.55, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = '#14100e';
    ctx.beginPath();
    ctx.arc(head.x + headR * 0.55, head.y - 1, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Front arm: guard, or the punch itself.
    let glove = { x: 22, y: shoulder.y + 12 };
    if (atk && atk.name === 'punch') {
      const ext = atk.phase === 'startup' ? atk.t * 0.25 : atk.phase === 'active' ? 1 : 1 - atk.t;
      glove = { x: 22 + ext * (f.def.moves.punch.reach * 0.8 - 12), y: shoulder.y + 8 };
      drawArm(f, shoulder, { x: 14, y: shoulder.y + 16 }, glove, c);
    } else if (f.state === 'blockstun') {
      drawArm(f, shoulder, { x: 16, y: shoulder.y + 14 }, { x: 24, y: shoulder.y + 2 }, c);
      // The guard flash: a bright arc where the blow was caught.
      ctx.strokeStyle = 'rgba(126,231,255,0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(f.def.bodyWidth * 0.62, -H * 0.52, 40, -1.1, 1.1);
      ctx.stroke();
    } else {
      drawArm(f, shoulder, { x: 12, y: shoulder.y + 18 }, glove, c);
    }

    // A landed hit flashes the body white for its first frames.
    if (f.state === 'hitstun' && f.stateT <= 5) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(0, -H * 0.5, f.def.bodyWidth * 0.62, H * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawArm(f, shoulder, elbow, glove, c) {
    ctx.strokeStyle = c.skin;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(shoulder.x + 4, shoulder.y + 6);
    ctx.lineTo(elbow.x, elbow.y);
    ctx.lineTo(glove.x, glove.y);
    ctx.stroke();
    ctx.fillStyle = f.def.colors.accent;
    ctx.beginPath();
    ctx.arc(glove.x, glove.y, 8.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFallen(f, time) {
    const c = f.def.colors;
    ctx.save();
    ctx.translate(f.x, FIELD.groundY - 8);
    ctx.scale(f.facing, 1);
    const settle = Math.min(1, f.stateT / 18);
    const y = -6 * settle;
    // Legs sprawled, torso flat, head to the side.
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, y);
    ctx.lineTo(-62, y + 2);
    ctx.moveTo(-14, y - 4);
    ctx.lineTo(-56, y - 12);
    ctx.stroke();
    ctx.fillStyle = c.main;
    ctx.beginPath();
    ctx.ellipse(4, y - 4, 36, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c.skin;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(16, y - 6);
    ctx.lineTo(44, y + 4);
    ctx.stroke();
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.arc(42, y - 8, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.hair;
    ctx.fillRect(28, y - 22, 28, 9);
    // Dizzy stars circling the head.
    ctx.fillStyle = '#ffd23e';
    for (let i = 0; i < 3; i += 1) {
      const a = time * 3.4 + (i * Math.PI * 2) / 3;
      const sx = 42 + Math.cos(a) * 20;
      const sy = y - 30 + Math.sin(a) * 6;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEffects(m) {
    for (const p of m.fx.particles) {
      const lifeT = p.age / p.life;
      ctx.globalAlpha = Math.max(0, 1 - lifeT);
      if (p.ring) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * (1 - lifeT) + 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.3 + lifeT), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.55;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.022, p.y - p.vy * 0.022);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const t of m.fx.texts) {
      const a = Math.max(0, 1 - t.age / t.life);
      ctx.globalAlpha = a;
      ctx.font = `900 25px ${FONT}`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(10,5,24,0.85)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  function healthBar(x, y, w, f, flip) {
    const frac = Math.max(0, f.health / MATCH.health);
    const ghost = Math.max(0, f.ghostHealth / MATCH.health);
    ctx.fillStyle = PALETTE.barBack;
    ctx.fillRect(x - 3, y - 3, w + 6, 32);
    ctx.fillStyle = '#3d2f5e';
    ctx.fillRect(x, y, w, 26);
    const gw = w * ghost;
    const hw = w * frac;
    ctx.fillStyle = PALETTE.barGhost;
    ctx.fillRect(flip ? x + w - gw : x, y, gw, 26);
    const grad = ctx.createLinearGradient(x, y, x, y + 26);
    const main = f.def.id === 'kira' ? PALETTE.barKira : PALETTE.barBoro;
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, main);
    grad.addColorStop(1, main);
    ctx.fillStyle = grad;
    if (f.health <= 25 && f.health > 0) ctx.globalAlpha = 0.72 + Math.sin(performance.now() / 90) * 0.28;
    ctx.fillRect(flip ? x + w - hw : x, y, hw, 26);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,246,234,0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, 26);
  }

  function drawHUD(m) {
    const [a, b] = m.fighters;
    ctx.textBaseline = 'alphabetic';
    healthBar(40, 44, 492, a, false);
    healthBar(FIELD.width - 40 - 492, 44, 492, b, true);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 24px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(a.def.name, 40, 34);
    ctx.textAlign = 'right';
    ctx.fillText(b.def.name, FIELD.width - 40, 34);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    ctx.fillText(a.def.title, 122, 34);
    ctx.textAlign = 'right';
    ctx.fillText(b.def.title, FIELD.width - 122, 34);
    // Round pips.
    for (let side = 0; side < 2; side += 1) {
      for (let i = 0; i < MATCH.winsNeeded; i += 1) {
        const x = side === 0 ? 52 + i * 24 : FIELD.width - 52 - i * 24;
        ctx.beginPath();
        ctx.arc(x, 92, 7, 0, Math.PI * 2);
        if (m.wins[side] > i) {
          ctx.fillStyle = side === 0 ? PALETTE.barKira : PALETTE.barBoro;
          ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(255,246,234,0.55)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
    }
    // The clock.
    ctx.fillStyle = PALETTE.barBack;
    ctx.fillRect(588, 30, 104, 58);
    ctx.strokeStyle = 'rgba(255,246,234,0.5)';
    ctx.strokeRect(588, 30, 104, 58);
    ctx.fillStyle = m.timer <= 10.5 && m.phase === 'fight' ? '#ff5a3c' : PALETTE.text;
    ctx.font = `900 36px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(0, Math.ceil(m.timer))), 640, 72);
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`ROUND ${m.round}`, 640, 108);
  }

  function bigText(text, y, size, fill, glowColor) {
    ctx.font = `900 ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.save();
    if (glowColor) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 30;
    }
    ctx.lineWidth = size / 7;
    ctx.strokeStyle = 'rgba(12,5,26,0.9)';
    ctx.strokeText(text, 640, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, 640, y);
    ctx.restore();
  }

  function drawBanner(m) {
    if (m.phase === 'intro') {
      if (m.phaseT < MATCH.introSeconds * 60 * 0.55) bigText(`ROUND ${m.round}`, 300, 84, '#fff6ea', PALETTE.neonAlt);
      else bigText('FIGHT!', 300, 96, '#7dff8a', '#2bd95f');
    } else if (m.phase === 'fight' && m.phaseT < 22) {
      ctx.globalAlpha = 1 - m.phaseT / 22;
      bigText('FIGHT!', 300, 96, '#7dff8a', '#2bd95f');
      ctx.globalAlpha = 1;
    } else if (m.phase === 'end') {
      if (m.timeout) {
        bigText('TIME UP', 290, 84, '#fff6ea', PALETTE.neonAlt);
        ctx.font = `800 30px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = PALETTE.text;
        const note = m.roundWinner < 0 ? 'A draw — the round is replayed' : `${m.fighters[m.roundWinner].def.name} takes the round on health`;
        ctx.fillText(note, 640, 344);
      } else {
        bigText('K.O.!', 300, 120, '#ff5a3c', '#ff2d55');
      }
    }
  }

  function drawTitle(view) {
    ctx.fillStyle = 'rgba(10,5,24,0.34)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mute the stage's own neon sign behind the logo so the two never collide.
    ctx.fillStyle = 'rgba(13,8,28,0.6)';
    ctx.fillRect(0, 52, FIELD.width, 252);
    ctx.textAlign = 'center';
    ctx.font = `900 58px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('ROOFTOP', 640, 138);
    ctx.save();
    ctx.shadowColor = PALETTE.neon;
    ctx.shadowBlur = 34;
    ctx.font = `900 118px ${FONT}`;
    ctx.fillStyle = '#ff6f9c';
    ctx.fillText('RUMBLE', 640, 248);
    ctx.restore();
    ctx.font = `600 19px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('One keyboard. Two fighters. No mercy.', 640, 286);

    const items = ['1 PLAYER  ·  VS CPU', '2 PLAYERS  ·  VERSUS'];
    for (let i = 0; i < items.length; i += 1) {
      const y = 356 + i * 52;
      const selected = view.menuIndex === i;
      ctx.font = `900 30px ${FONT}`;
      if (selected) {
        ctx.save();
        ctx.shadowColor = PALETTE.neonAlt;
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#aef4ff';
        ctx.fillText(`▶  ${items[i]}`, 640, y);
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(255,246,234,0.75)';
        ctx.fillText(items[i], 640, y);
      }
    }
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Choose with W / S or ↑ / ↓, start with ENTER', 640, 478);

    // The controls, one column per fighter.
    ctx.fillStyle = 'rgba(10,5,24,0.55)';
    ctx.fillRect(70, 512, 520, 128);
    ctx.fillRect(690, 512, 520, 128);
    ctx.textAlign = 'left';
    ctx.font = `900 20px ${FONT}`;
    ctx.fillStyle = PALETTE.barKira;
    ctx.fillText('PLAYER 1 — KIRA', 96, 548);
    ctx.fillStyle = PALETTE.barBoro;
    ctx.fillText('PLAYER 2 — BORO', 716, 548);
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('A / D  move      W  jump      S  crouch', 96, 582);
    ctx.fillText('F  punch (fast)      G  kick (long, heavy)', 96, 612);
    ctx.fillText('← / →  move      ↑  jump      ↓  crouch', 716, 582);
    ctx.fillText('K  punch (fast)      L  kick (long, heavy)', 716, 612);
    ctx.textAlign = 'center';
    ctx.font = `700 16px ${FONT}`;
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('Hold AWAY from your rival to BLOCK — first to win 2 rounds takes the roof', 640, 676);
  }

  function drawVictory(view) {
    const m = view.match;
    const winner = m.fighters[m.matchWinner];
    ctx.fillStyle = 'rgba(10,5,24,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = 'rgba(13,8,28,0.5)';
    ctx.fillRect(0, 150, FIELD.width, 190);
    bigText(`${winner.def.name} WINS`, 268, 96, winner.def.id === 'kira' ? '#ff8a5c' : '#5fb2ff', winner.def.colors.main);
    ctx.textAlign = 'center';
    ctx.font = `700 24px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${winner.def.title} rules the rooftop, ${m.wins[m.matchWinner]} rounds to ${m.wins[1 - m.matchWinner]}`, 640, 322);
    ctx.font = `600 19px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('ENTER — rematch        T — title screen', 640, 386);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10,5,24,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    bigText('PAUSED', 330, 72, '#fff6ea', PALETTE.neonAlt);
    ctx.font = `600 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('P or ESC to resume', 640, 372);
  }

  return { draw };
}
