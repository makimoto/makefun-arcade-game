// make.fun hand-in entrypoint (Node 22, standard library only). Copies the
// static game and the captured screenshots into the output directory and
// writes dossier.json through the kit's vendor builder, unchanged. Running
// it twice into the same directory yields byte-identical output: the
// destination folders are cleared first so no stale file can leak in.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const root = import.meta.dirname;
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

try {
  mkdirSync(output, { recursive: true });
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
