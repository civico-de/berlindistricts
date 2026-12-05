import { execFileSync } from 'node:child_process';
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  renameSync,
  rmSync,
  rmdirSync,
  writeFileSync,
} from 'node:fs';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DARK_MODES, PAGES, STREAMS } from './lib/catalog';

const target = process.argv[2];
if (!target || process.argv.length !== 3)
  throw new Error('Usage: bun run screenshots:english <new-output-directory>');
const dest = resolve(target);
if (lstatSync(dest, { throwIfNoEntry: false }))
  throw new Error(`Output directory already exists: ${dest}`);
mkdirSync(dirname(dest), { recursive: true });

const repo = fileURLToPath(new URL('../', import.meta.url));
const project = 'berlindistricts-gallery-' + randomUUID().slice(0, 12);
const compose = ['compose', '-f', 'docker-compose.yml', '-p', project];
const files = mkdtempSync(join(dirname(dest), '.capture-'));
const scratch = mkdtempSync(join(tmpdir(), 'berlindistricts-gallery-'));
const env = {
  ...process.env,
  CK_COMPOSE_PROJECT: project,
  BASE_URL: `http://${project}.localhost`,
  BERLIN_CAPTURE_AUTH: join(scratch, 'auth.json'),
  BERLIN_CAPTURE_DIR: files,
};

function run(command: string, args: string[]) {
  execFileSync(command, args, { cwd: repo, env, stdio: 'inherit' });
}

try {
  // A new Compose project contains only the stock installation and our synthetic fixtures.
  run('docker', [
    ...compose,
    'up',
    '--detach',
    '--pull',
    'never',
    '--wait',
    '--wait-timeout',
    '480',
    'app',
    'maildev',
  ]);
  run('docker', [
    ...compose,
    'exec',
    '-T',
    'app',
    'cv',
    'scr',
    'ext/berlindistricts/demo/seed.php',
  ]);
  run('docker', [...compose, 'exec', '-T', 'app', 'cv', 'flush']);
  run('bun', [
    'playwright',
    'test',
    'tests/visual-regression.spec.ts',
    '--max-failures=1',
    '--output',
    join(scratch, 'results'),
  ]);

  const images: string[] = [];
  for (const stream of STREAMS) {
    for (const mode of DARK_MODES) {
      const pngs = readdirSync(join(files, stream, mode));
      for (const page of PAGES) {
        const name = page.name + '.png';
        if (pngs.includes(name)) images.push(`${stream}/${mode}/${name}`);
        else if (page.name !== 'dresscode') throw new Error(`Missing ${stream}/${mode}/${name}`);
      }
    }
  }
  writeFileSync(
    join(files, 'capture.json'),
    JSON.stringify({ locale: 'en_US', images }, null, 2) + '\n',
  );
  // Reserve the name even if another run or a symlink appeared during capture.
  mkdirSync(dest);
  try {
    renameSync(files, dest);
  } catch (error) {
    rmdirSync(dest);
    throw error;
  }
  console.log(`Captured ${images.length} English screenshots in ${dest}`);
} finally {
  try {
    run('docker', [...compose, 'down', '--volumes']);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
    rmSync(files, { recursive: true, force: true });
  }
}
