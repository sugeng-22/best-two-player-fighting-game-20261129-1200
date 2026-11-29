[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sugeng-22/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sugeng-22/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# Rooftop Rumble

A two-player fighting game for one keyboard, played on a neon-lit rooftop at
dusk. Two original fighters — **Kira, the Storm Dancer** (fast, light, long
kick) and **Boro, the Rooftop Wall** (slow, heavy, hard hands) — trade punches
and kicks in best-of-three rounds under a 60-second clock. Play it against a
friend on the same keyboard, or against the CPU on your own.

It is a complete game: title screen with mode select, round intros, health
bars with a draining ghost bar, a round timer, blocking with chip damage,
hitstop, screen shake, hit sparks and damage numbers, K.O. and time-up
decisions, a victory screen, pause, and a rematch. All art is drawn
procedurally on a canvas and all sound is synthesized with WebAudio — there
are no image or audio files, and the game runs fully offline from its own
files.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit
http://localhost:8080). Choose a mode with **W / S** or **↑ / ↓** and press
**ENTER**.

| | Player 1 — Kira | Player 2 — Boro |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Crouch | S | ↓ |
| Punch (fast, short) | F | K |
| Kick (slow, long, heavy) | G | L |

- **Block** by holding *away* from your opponent. Blocked hits deal only a
  little chip damage, but they still push you back — don't get cornered.
- Punch and kick are different tools: the punch is quick and safe, the kick
  reaches further and hits harder but leaves you open if it whiffs. Reading
  which one your opponent wants is the whole game.
- First to win **2 rounds** takes the match. If the clock runs out, the
  fighter with more health takes the round.
- **P** or **ESC** pauses. On the victory screen, **ENTER** is a rematch and
  **T** returns to the title.

In one-player mode the CPU closes distance, mixes its punches and kicks, and
guards some — not all — of your swings.

## Layout

- `game/index.html` — the page.
- `game/src/config.js` — every tuning number: the arena, the clock, both
  fighters' move tables (startup / active / recovery frames, reach, damage).
- `game/src/input.js` — both players' keyboards, spoken as one shared
  "intent" that the CPU and the screenshot scripts also use.
- `game/src/fighter.js` — a fighter's physics, state machine and hit
  resolution.
- `game/src/match.js` — rounds, the clock, hitstop, win detection.
- `game/src/ai.js` — the CPU opponent.
- `game/src/effects.js` — sparks, guard flashes, damage numbers, screen shake.
- `game/src/render.js` — the stage, the procedural fighters, HUD and screens.
- `game/src/shots.js` — the scripted scenes behind the screenshots
  (`?shot=start|play|clash|end`).
- `game/src/main.js` — boot and the fixed-step loop.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library in
  `vendor/`.
- `serve.ts` — a tiny local server for playing the game during development.

## License

MIT — see `LICENSE`.
