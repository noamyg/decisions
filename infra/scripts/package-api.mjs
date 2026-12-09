// Builds the API and the UI, and packages the API for Lambda in infra/build/api:
// dist/, production node_modules and run.sh, the Web Adapter's start command (D-039).
import { execSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const infra = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(infra, '..');
const api = resolve(root, 'apps/api');
const out = resolve(infra, 'build/api');
const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit' });

if (process.platform === 'win32') {
  // Lambda runs run.sh directly; a zip made on Windows loses its executable bit.
  console.error('Deploy from Linux, macOS, WSL or GitHub Actions: a Lambda package made on Windows cannot start.');
  process.exit(1);
}

run('npm run build', api);
run('npx ng build --configuration production,hosted', resolve(root, 'apps/web'));

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(resolve(api, 'dist'), resolve(out, 'dist'), { recursive: true, filter: (p) => !p.endsWith('.d.ts') && !p.endsWith('.tsbuildinfo') });
for (const f of ['package.json', 'package-lock.json']) cpSync(resolve(api, f), resolve(out, f));
run('npm ci --omit=dev --ignore-scripts --no-audit --no-fund', out);
writeFileSync(resolve(out, 'run.sh'), '#!/bin/sh\nexec node dist/main.js\n');
chmodSync(resolve(out, 'run.sh'), 0o755);
console.log(`API packaged in ${out}`);
