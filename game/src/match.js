// The match: two fighters, a 60-second clock, rounds of first-to-two-wins.
// Phases: intro ("ROUND n" -> "FIGHT!") -> fight -> end (the KO replay beat)
// -> next intro, or matchover when a fighter owns two rounds. Hitstop freezes
// both fighters for a few frames on a landed blow — that pause is the feel.
import { FIELD, FIGHTERS, MATCH, STEP } from './config.js';
import { createFighter, resetFighter, separate, stepFighter } from './fighter.js';
import { addDamageText, burstBlock, burstDust, burstHit, createEffects, stepEffects } from './effects.js';
import { emptyIntent } from './input.js';

const START_X = [430, 850];

export function createMatch() {
  const fighters = [
    createFighter(FIGHTERS[0], START_X[0], 1),
    createFighter(FIGHTERS[1], START_X[1], -1),
  ];
  return {
    fighters,
    fx: createEffects(),
    phase: 'intro',
    phaseT: 0,
    round: 1,
    wins: [0, 0],
    timer: MATCH.roundSeconds,
    freeze: 0,
    slowAcc: 0,
    roundWinner: -1,
    matchWinner: -1,
    timeout: false,
    time: 0,
    announced: '',
  };
}

export function resetMatch(m) {
  m.round = 1;
  m.wins = [0, 0];
  m.matchWinner = -1;
  startRound(m);
}

function startRound(m) {
  resetFighter(m.fighters[0], START_X[0], 1);
  resetFighter(m.fighters[1], START_X[1], -1);
  m.timer = MATCH.roundSeconds;
  m.phase = 'intro';
  m.phaseT = 0;
  m.freeze = 0;
  m.roundWinner = -1;
  m.timeout = false;
  m.announced = '';
}

function routeEvents(m, events, audio) {
  for (const ev of events) {
    if (ev.type === 'swing') {
      audio.swing();
    } else if (ev.type === 'whiff') {
      audio.whiff();
    } else if (ev.type === 'jump') {
      audio.jump();
    } else if (ev.type === 'blocked') {
      burstBlock(m.fx, ev.at.x, ev.at.y);
      addDamageText(m.fx, ev.defender.x, ev.defender.y - ev.defender.def.height - 26, `-${ev.damage}`, '#9be9ff');
      audio.block();
      m.freeze = Math.max(m.freeze, 2);
    } else if (ev.type === 'hit') {
      burstHit(m.fx, ev.at.x, ev.at.y, ev.attacker.def.colors.accent, ev.heavy);
      addDamageText(m.fx, ev.defender.x, ev.defender.y - ev.defender.def.height - 26, `-${ev.damage}`, '#ffffff');
      audio.hit(ev.heavy);
      m.freeze = Math.max(m.freeze, ev.hitstop);
    } else if (ev.type === 'ko') {
      burstHit(m.fx, ev.at.x, ev.at.y, ev.attacker.def.colors.accent, true);
      burstDust(m.fx, ev.defender.x);
      audio.ko();
      m.freeze = Math.max(m.freeze, 9);
    }
  }
}

function stepFighters(m, intents, audio, rate) {
  m.slowAcc += rate;
  while (m.slowAcc >= 1) {
    m.slowAcc -= 1;
    const events = [];
    m.fighters[0].intent = intents[0];
    m.fighters[1].intent = intents[1];
    stepFighter(m.fighters[0], m.fighters[1], events);
    stepFighter(m.fighters[1], m.fighters[0], events);
    separate(m.fighters[0], m.fighters[1]);
    routeEvents(m, events, audio);
  }
}

/**
 * Advance the whole match one fixed step. Intents are read only during the
 * fight phase; every other phase drives the fighters with empty hands.
 */
export function stepMatch(m, intents, audio) {
  m.time += STEP;
  m.phaseT += 1;
  const idle = [emptyIntent(), emptyIntent()];

  if (m.phase === 'intro') {
    stepFighters(m, idle, audio, 1);
    stepEffects(m.fx, STEP);
    if (m.announced !== 'round') {
      m.announced = 'round';
      audio.announce(false);
    }
    if (m.phaseT >= MATCH.introSeconds * 60) {
      m.phase = 'fight';
      m.phaseT = 0;
      m.announced = 'fight';
      audio.announce(true);
    }
    return;
  }

  if (m.phase === 'fight') {
    if (m.freeze > 0) {
      m.freeze -= 1;
      stepEffects(m.fx, STEP * 0.2);
      return;
    }
    stepFighters(m, intents, audio, 1);
    stepEffects(m.fx, STEP);
    for (const f of m.fighters) {
      if (f.ghostHealth > f.health) f.ghostHealth = Math.max(f.health, f.ghostHealth - STEP * 14);
    }
    const [a, b] = m.fighters;
    if (a.state === 'ko' || b.state === 'ko') {
      m.roundWinner = a.state === 'ko' ? 1 : 0;
      m.wins[m.roundWinner] += 1;
      m.phase = 'end';
      m.phaseT = 0;
      return;
    }
    m.timer -= STEP;
    if (m.timer <= 0) {
      m.timer = 0;
      m.timeout = true;
      m.roundWinner = a.health === b.health ? -1 : a.health > b.health ? 0 : 1;
      if (m.roundWinner >= 0) m.wins[m.roundWinner] += 1;
      m.phase = 'end';
      m.phaseT = 0;
    }
    return;
  }

  if (m.phase === 'end') {
    // Half-speed: the loser falls, the winner settles, the banner breathes.
    stepFighters(m, idle, audio, 0.5);
    stepEffects(m.fx, STEP);
    if (m.phaseT >= MATCH.endSeconds * 60) {
      if (m.roundWinner >= 0 && m.wins[m.roundWinner] >= MATCH.winsNeeded) {
        m.matchWinner = m.roundWinner;
        m.phase = 'matchover';
        m.phaseT = 0;
      } else {
        if (m.roundWinner >= 0) m.round += 1;
        startRound(m);
      }
    }
    return;
  }

  // matchover: let the winner idle on the stage behind the victory panel.
  stepFighters(m, idle, audio, 1);
  stepEffects(m.fx, STEP);
}
