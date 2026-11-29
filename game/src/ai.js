// The CPU opponent for one-player mode. It thinks a few times a second and
// answers with the same intent a keyboard would: close the distance, strike
// when a move can reach, sometimes guard when the opponent swings, and mix
// punches (fast, short) with kicks (slow, long) so a player must read it.
import { emptyIntent } from './input.js';

export function createAI() {
  let plan = emptyIntent();
  let planFrames = 0;
  let blockFrames = 0;

  function intent(self, foe) {
    planFrames -= 1;

    // A committed guard outranks the plan until it runs out.
    if (blockFrames > 0) {
      blockFrames -= 1;
      const hold = emptyIntent();
      if (foe.x >= self.x) hold.left = true;
      else hold.right = true;
      return hold;
    }
    if (planFrames > 0) return plan;

    plan = emptyIntent();
    planFrames = 5 + Math.floor(Math.random() * 6);

    const dist = Math.abs(foe.x - self.x);
    const toward = foe.x >= self.x ? 'right' : 'left';
    const away = foe.x >= self.x ? 'left' : 'right';
    const foeSwinging = foe.state === 'attack' && foe.stateT < 12;

    // Guard a swing that can reach us — not always, or it would never lose.
    if (foeSwinging && dist < 210 && Math.random() < 0.55) {
      blockFrames = 9 + Math.floor(Math.random() * 10);
      return intent(self, foe);
    }

    const kickRange = self.def.bodyWidth / 2 + self.def.moves.kick.reach + foe.def.bodyWidth / 2;
    const punchRange = self.def.bodyWidth / 2 + self.def.moves.punch.reach + foe.def.bodyWidth / 2;

    if (dist > kickRange + 130) {
      plan[toward] = true;
      if (dist > 300 && Math.random() < 0.16) plan.up = true; // jump in
    } else if (dist > kickRange + 8) {
      if (Math.random() < 0.82) plan[toward] = true;
      else plan.kick = true;
    } else if (dist > punchRange) {
      const roll = Math.random();
      if (roll < 0.52) plan.kick = true;
      else if (roll < 0.72) plan[toward] = true;
      else if (roll < 0.82) plan[away] = true;
      else plan.down = true;
    } else {
      const roll = Math.random();
      if (roll < 0.5) plan.punch = true;
      else if (roll < 0.78) plan.kick = true;
      else if (roll < 0.88) plan[away] = true;
      else plan.down = true;
    }
    return plan;
  }

  return { intent };
}
