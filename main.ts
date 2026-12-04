// main.ts — the entrypoint (Node 22, standard library only). It hands the
// game in: copies this repository's game/ and screenshots/ to /output and
// writes /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The dossier caps are the scorer's own: text capped at 160 KiB, at most 4
// screenshots of 256 KiB, game/ at most 993 files and 48 MiB, paths at most
// 1000 bytes. buildDossier enforces them; anything it refuses, we report
// and exit 1 so a bad entry is caught here, not at the gate.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: DOSSIER_MAX_IMAGES, max_bytes: DOSSIER_MAX_BYTES },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function handIn() {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`starlight-chart: wrote ${join(outDir, 'dossier.json')} (${dossier.length} bytes)`);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`starlight-chart: dossier refused — ${err.message}`);
    console.error('Fix the files the message names, then run main.ts again.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
