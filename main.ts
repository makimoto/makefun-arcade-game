import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const root = import.meta.dirname;
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

try {
  mkdirSync(output, { recursive: true });
  // Clear destinations first so a re-run into the same output directory can
  // never carry stale files into the dossier.
  rmSync(join(output, 'game'), { recursive: true, force: true });
  cpSync(join(root, 'game'), join(output, 'game'), { recursive: true });
  const screenshots = join(root, 'screenshots');
  const destination = join(output, 'screenshots');
  rmSync(destination, { recursive: true, force: true });
  if (existsSync(screenshots)) {
    cpSync(screenshots, destination, { recursive: true });
  } else {
    mkdirSync(destination, { recursive: true });
  }
  const dossier = buildDossier(output, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(output, 'dossier.json'), dossier);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`Dossier refused${error.limit ? ` (${error.limit})` : ''}\n${error.message}`);
  process.exitCode = 1;
}
