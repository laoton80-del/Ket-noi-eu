import fs from 'node:fs';
import path from 'node:path';

const MARKER = '.p2p-failclosed-rev2-disposable';
const treeArg = process.argv[2];
const stubDirArg = process.argv[3];
if (!treeArg || !stubDirArg) {
  console.error('usage: install-stubs.mjs <disposableTree> <stubDir>');
  process.exit(2);
}

function refuse(reason) {
  console.error(`REFUSE: ${reason}`);
  process.exit(2);
}

function realOrResolve(input) {
  const resolved = path.resolve(input);
  try {
    return fs.realpathSync.native ? fs.realpathSync.native(resolved) : fs.realpathSync(resolved);
  } catch {
    return resolved;
  }
}

function winKey(input) {
  return realOrResolve(input).replace(/\//g, '\\').replace(/[\\]+$/, '').toLowerCase();
}

function isSameOrInside(child, parent) {
  const c = winKey(child);
  const p = winKey(parent);
  return c === p || c.startsWith(`${p}\\`);
}

const tree = realOrResolve(treeArg);
const stubDir = realOrResolve(stubDirArg);
const canonical = realOrResolve('C:\\KNG\\ket-noi-eu');

if (isSameOrInside(tree, canonical)) {
  refuse('canonical repository path is not a disposable test tree');
}
if (fs.existsSync(path.join(tree, '.git'))) {
  refuse('refusing real repository root or integration checkout that contains .git');
}
if (!fs.existsSync(path.join(tree, MARKER))) {
  refuse('tree is not a harness-created disposable test tree');
}

const map = [
  ['wallet.ts', 'src/state/wallet.ts'],
  ['AnalyticsService.ts', 'src/services/AnalyticsService.ts'],
  ['apiClient.ts', 'src/services/apiClient.ts'],
  ['prisma.ts', 'src/lib/prisma.ts'],
  ['tourismSettlementMode.ts', 'src/config/tourismSettlementMode.ts'],
  ['tourismHeldBookingCancelEligibility.ts', 'src/services/tourism/tourismHeldBookingCancelEligibility.ts'],
  ['tourismHeldBookingConfirmEligibility.ts', 'src/services/tourism/tourismHeldBookingConfirmEligibility.ts'],
  ['tourismOpsCancelPolicy.ts', 'src/services/tourism/tourismOpsCancelPolicy.ts'],
  ['StripeBillingService.ts', 'src/services/api/StripeBillingService.ts'],
  ['serviceResult.ts', 'src/types/serviceResult.ts'],
];

for (const [from, to] of map) {
  const dest = path.join(tree, to);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(stubDir, from), dest);
}
console.log('STUBS_INSTALLED', tree);
