// Rooftop Rumble — hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ (open game/index.html in a desktop
// browser, no build step, no network). This program hands it in: it copies game/
// and screenshots/ into the output directory and writes dossier.json there with
// buildDossier from the vendored make.fun library, exactly as the kit requires.
//
// In the grader the output directory is /output; anywhere else, point
// MAKEFUN_OUTPUT_DIR at a folder to rehearse the hand-in:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with `node serve.ts` (http://localhost:8080).

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty, so a local run refuses anything the
// scorer would refuse: at most 4 screenshots of 256 KiB, at most 993 entries
// and 48 MiB under game/, no game/ path over 1,000 bytes, dossier text capped.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`handed in: game/ + screenshots/ + dossier.json -> ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
