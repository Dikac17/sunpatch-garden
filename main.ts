// Sunpatch Garden — the entrypoint (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Pre-flight: fail fast with a plain message when the entry is incomplete,
// instead of copying a half-built game and learning it from a refusal.
const missing = [];
if (!existsSync(join(here, 'game', 'index.html'))) missing.push('game/index.html (the page a browser opens)');
if (!existsSync(join(here, 'screenshots'))) missing.push('screenshots/ (the screenshots the judge sees)');
else if (readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.')).length === 0) {
  missing.push('screenshots/ holds no image');
}
if (missing.length > 0) {
  console.error(`main.ts: entry incomplete — missing ${missing.join('; ')}`);
  process.exitCode = 1;
  process.exit();
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes
// the bytes; the others refuse an entry the scorer would refuse (more than
// 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB
// of game files in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(audit(out, caps, err));
  process.exitCode = 1;
}

// A short audit of what buildDossier refused: each problem on its own line,
// so a local run shows every fix at once instead of one refusal at a time.
function audit(dir: string, caps: DossierCaps, err: Error): string {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  }
  let gameFiles = 0;
  let gameBytes = 0;
  const walk = (path: string) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const full = join(path, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        gameFiles++;
        gameBytes += lstatSync(full).size;
      }
    }
  };
  if (existsSync(gameDir)) walk(gameDir);
  if (gameFiles > (caps.game_max_files ?? Infinity)) {
    found.push(`dossier cap: game/ has ${gameFiles} files (max ${caps.game_max_files})`);
  }
  if (gameBytes > (caps.game_max_bytes ?? Infinity)) {
    found.push(`dossier cap: game/'s files come to ${gameBytes} bytes (max ${caps.game_max_bytes})`);
  }
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir)
      .filter((name) => !name.startsWith('.') && lstatSync(join(shotsDir, name)).isFile())
      .sort();
    const maxShots = caps.screenshots?.max ?? 4;
    const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) {
      found.push(`dossier cap: screenshots/ has ${shots.length} files (max ${maxShots}): ${shots.join(', ')}`);
    }
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} is ${bytes} bytes (max ${maxShotBytes})`);
      }
    }
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} reason${found.length === 1 ? '' : 's'}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
