// Sunpatch Garden — the program that hands the game in (Node 22,
// standard library only). It copies this repository's game/ and
// screenshots/ into the output directory and writes dossier.json with
// the vendored make.fun library, exactly as the kit asks.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { closeSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps for this bounty: the dossier text cap, at most
// four screenshots of 256 KiB, and the game tree's file and size caps.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
const DOSSIER_MAX_BYTES = 1572864; // 1.5 MiB, the gate's dossier cap

// Fail fast, before any copying, on the things the gate would refuse
// and buildDossier would only report one at a time: the page missing
// or too big, and screenshots outside their count, size or format.
function preflight(): string[] {
  const problems: string[] = [];
  const indexPath = join(repoRoot, 'game', 'index.html');
  if (!existsSync(indexPath)) problems.push('game/index.html is missing');
  else if (statSync(indexPath).size > 1048576) {
    problems.push(`game/index.html is ${statSync(indexPath).size} bytes (max 1048576)`);
  }
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
    return problems;
  }
  const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    const bytes = statSync(path).size;
    if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
  }
  return problems;
}

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) copyTree(src, dst);
    else if (entry.isFile()) cpSync(src, dst);
    else throw new Error(`refusing to copy ${src}: only plain files and directories`);
  }
}

function countFiles(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += 1;
    if (entry.isDirectory()) n += countFiles(join(dir, entry.name));
  }
  return n;
}

const early = preflight();
if (early.length > 0) {
  console.error('main.ts: entry fails its own preflight checks:');
  for (const line of early) console.error(`  ${line}`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
copyTree(join(repoRoot, 'game'), join(outDir, 'game'));
copyTree(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));

const gameCount = countFiles(join(outDir, 'game'));
const shotNames = readdirSync(join(outDir, 'screenshots'))
  .filter((name) => !name.startsWith('.'))
  .sort();
const shotBytes = shotNames.map((name) => statSync(join(outDir, 'screenshots', name)).size);

let dossier: Uint8Array;
try {
  dossier = buildDossier(outDir, CAPS);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused: ${err.message}`);
    console.error(`main.ts: game/ holds ${gameCount} entries; screenshots: ${shotNames.map((n, i) => `${n} (${shotBytes[i]} bytes)`).join(', ') || 'none'}`);
    process.exit(1);
  }
  throw err;
}
writeFileSync(join(outDir, 'dossier.json'), dossier);

console.log(`sunpatch-garden: wrote ${outDir}/dossier.json (${dossier.length} bytes of ${DOSSIER_MAX_BYTES} max)`);
console.log(`sunpatch-garden: game/ ${gameCount} entries, screenshots: ${shotNames.join(', ')} (${shotBytes.reduce((a, b) => a + b, 0)} bytes in all)`);
