// The screenshot scenes behind ?shot=start|play|clash|end. Each plays the
// real match forward with scripted intents — no staged artwork — so what the
// camera catches is exactly what a player sees: the title over the idle
// fighters, a mid-fight exchange with sparks and a caught guard, a crouched
// block against a heavy kick, and a finished match on the victory screen.
import { createMatch, stepMatch } from './match.js';
import { emptyIntent } from './input.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function intent(patch) {
  return Object.assign(emptyIntent(), patch);
}

/** Run `frames` steps, feeding intents from fn(frame, match). */
function run(match, audio, frames, fn) {
  for (let i = 0; i < frames; i += 1) {
    stepMatch(match, fn(i, match), audio);
  }
}

function freshFight(audio) {
  const match = createMatch();
  match.phase = 'fight';
  match.phaseT = 0;
  return match;
}

function stagePlay(audio) {
  const m = freshFight(audio);
  run(m, audio, 130, (i) => {
    const kira = emptyIntent();
    const boro = emptyIntent();
    if (i < 58) kira.right = true; // close the distance
    if (i === 59) kira.punch = true; // first blood: Boro is caught standing
    if (i === 80) boro.punch = true; // Boro answers once he has recovered
    if (i >= 96 && i < 110) kira.right = true; // Kira walks back into range
    if (i >= 114) boro.right = true; // Boro holds away — he is guarding now
    if (i === 110) kira.kick = true; // and Kira's kick crashes into the guard
    return [kira, boro];
  });
  return { match: m, screen: SCREEN_PLAY, menuIndex: 0 };
}

function stageClash(audio) {
  const m = freshFight(audio);
  run(m, audio, 86, (i) => {
    const kira = emptyIntent();
    const boro = emptyIntent();
    if (i < 66) {
      kira.right = true;
      boro.left = true;
    }
    if (i >= 65) {
      kira.left = true; // away from Boro: guarding
      kira.down = true; // crouched low under the kick
    }
    if (i === 67) boro.kick = true; // the heavy kick she is waiting for
    return [kira, boro];
  });
  return { match: m, screen: SCREEN_PLAY, menuIndex: 0 };
}

function stageEnd(audio) {
  const m = freshFight(audio);
  let kicks = false;
  let prev = emptyIntent();
  // Kira hunts a standing-still Boro down, round after round, until the
  // match is hers — however long the real rules take. Attacks are pressed
  // on a fresh edge (one step on, then off), as a real keyboard would.
  for (let i = 0; i < 60 * 240 && m.phase !== 'matchover'; i += 1) {
    const kira = emptyIntent();
    const [a, b] = m.fighters;
    if (m.phase === 'fight' && (a.state === 'idle' || a.state === 'walk' || a.state === 'crouch')) {
      const dist = Math.abs(b.x - a.x);
      const reach = a.def.bodyWidth / 2 + a.def.moves.punch.reach + b.def.bodyWidth / 2;
      if (dist > reach - 6) kira.right = true;
      else if (!prev.punch && !prev.kick) {
        kicks = !kicks;
        if (kicks) kira.kick = true;
        else kira.punch = true;
      }
    }
    stepMatch(m, [kira, emptyIntent()], audio);
    prev = kira;
  }
  run(m, audio, 20, () => [emptyIntent(), emptyIntent()]);
  return { match: m, screen: SCREEN_PLAY, menuIndex: 0 };
}

/** Stage the named scene and return the view the renderer should draw. */
export function stageShot(name, audio) {
  if (name === 'play') return stagePlay(audio);
  if (name === 'clash') return stageClash(audio);
  if (name === 'end') return stageEnd(audio);
  return { match: createMatch(), screen: SCREEN_TITLE, menuIndex: 0 };
}
