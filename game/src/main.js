// Boot and the one loop. The simulation advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one) and the renderer paints what
// is there. Screens: title (pick 1P vs CPU or 2P versus), play, paused; the
// match itself owns the round flow, including the victory screen.
//
// ?shot=start|play|clash|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady.
import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { createAI } from './ai.js';
import { ACTION_CONFIRM, ACTION_MENU_DOWN, ACTION_MENU_UP, ACTION_PAUSE, createInput } from './input.js';
import { createMatch, resetMatch, stepMatch } from './match.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const renderer = createRenderer(canvas);

function runShot(name) {
  const view = stageShot(name, audio);
  let painted = 0;
  function paint() {
    renderer.draw(view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  const match = createMatch();
  const ai = createAI();
  let screen = SCREEN_TITLE;
  let mode = 'cpu';
  let menuIndex = 0;
  let titleRequested = false;
  let announcedPhase = '';
  let accumulator = 0;
  let last = performance.now();

  window.addEventListener('keydown', (event) => {
    audio.unlock();
    if (event.code === 'KeyT') titleRequested = true;
  });

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    mode = menuIndex === 0 ? 'cpu' : 'versus';
    resetMatch(match);
    announcedPhase = '';
    screen = SCREEN_PLAY;
    audio.startMusic();
    announce(mode === 'cpu' ? 'One player versus the CPU. Round 1.' : 'Two players. Round 1.');
  }

  function toTitle() {
    screen = SCREEN_TITLE;
    audio.stopMusic();
    announce('Rooftop Rumble. Choose one player or two players, then press Enter.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_MENU_UP) {
        menuIndex = (menuIndex + 1) % 2;
        audio.select();
      }
      if (actions & ACTION_MENU_DOWN) {
        menuIndex = (menuIndex + 1) % 2;
        audio.select();
      }
      if (actions & ACTION_CONFIRM) startMatch();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // Playing.
    if (match.phase === 'matchover') {
      if (titleRequested) {
        titleRequested = false;
        toTitle();
        return;
      }
      if (actions & ACTION_CONFIRM) {
        resetMatch(match);
        announcedPhase = '';
        announce('Rematch. Round 1.');
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  }

  function step() {
    const p1 = input.intentP1();
    const p2 = mode === 'cpu'
      ? ai.intent(match.fighters[1], match.fighters[0])
      : input.intentP2();
    stepMatch(match, [p1, p2], audio);
    const phaseKey = `${match.phase}:${match.round}:${match.matchWinner}`;
    if (phaseKey !== announcedPhase) {
      announcedPhase = phaseKey;
      if (match.phase === 'fight') announce(`Round ${match.round}. Fight!`);
      else if (match.phase === 'end') announce(match.timeout ? 'Time up.' : 'K.O.!');
      else if (match.phase === 'matchover') announce(`${match.fighters[match.matchWinner].def.name} wins the match.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) {
          accumulator = 0;
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    // The title screen keeps the match's clock running so the stage breathes.
    if (screen === SCREEN_TITLE) match.time += 1 / 60;
    renderer.draw({ screen, match, menuIndex, mode });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY && match.phase !== 'matchover') {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Rooftop Rumble. Choose one player or two players, then press Enter.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
