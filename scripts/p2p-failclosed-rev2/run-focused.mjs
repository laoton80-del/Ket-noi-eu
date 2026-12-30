import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const sourceTree = process.argv[2];
const mode = process.argv[3];
if (!sourceTree || (mode !== 'preimage' && mode !== 'rev2')) {
  console.error('usage: run-focused.mjs <sourceTree> <preimage|rev2>');
  process.exit(2);
}

const MARKER = '.p2p-failclosed-rev2-disposable';
const resolvedSource = path.resolve(sourceTree);
const disposable = fs.mkdtempSync(path.join(os.tmpdir(), 'p2p-failclosed-rev2-'));

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dest);
    else fs.copyFileSync(src, dest);
  }
}

copyDir(path.join(resolvedSource, 'src'), path.join(disposable, 'src'));
copyDir(
  path.join(resolvedSource, 'scripts', 'p2p-failclosed-rev2'),
  path.join(disposable, 'scripts', 'p2p-failclosed-rev2')
);
const sourceModules = path.join(resolvedSource, 'node_modules');
if (!fs.existsSync(sourceModules)) {
  console.error('REFUSE: source tree has no node_modules for disposable focused run');
  process.exit(2);
}
fs.symlinkSync(sourceModules, path.join(disposable, 'node_modules'), 'junction');
fs.writeFileSync(path.join(disposable, MARKER), 'harness-created disposable tree\n');

const stubInstall = spawnSync(
  process.execPath,
  [
    path.join(disposable, 'scripts', 'p2p-failclosed-rev2', 'install-stubs.mjs'),
    disposable,
    path.join(disposable, 'scripts', 'p2p-failclosed-rev2', 'stubs'),
  ],
  { encoding: 'utf8' }
);
process.stdout.write(stubInstall.stdout ?? '');
process.stderr.write(stubInstall.stderr ?? '');
if ((stubInstall.status ?? 1) !== 0) {
  console.error(`DISPOSABLE_TREE=${disposable}`);
  process.exit(stubInstall.status ?? 1);
}

const tsxCli = path.join(resolvedSource, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const testRun = spawnSync(
  process.execPath,
  [
    tsxCli,
    path.join(disposable, 'scripts', 'p2p-failclosed-rev2', 'run-tests.ts'),
    disposable,
    mode,
  ],
  { encoding: 'utf8' }
);
process.stdout.write(testRun.stdout ?? '');
process.stderr.write(testRun.stderr ?? '');
console.log(`DISPOSABLE_TREE=${disposable}`);
process.exit(testRun.status ?? 1);
