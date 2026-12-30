/**
 * Focused source tests for P2P fail-closed behavior.
 * Does not read or assert migration SQL.
 * Usage: tsx scripts/p2p-failclosed-rev2/run-tests.ts <disposableTree> <preimage|rev2>
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const treeRoot = process.argv[2];
const mode = process.argv[3];
if (!treeRoot || (mode !== 'preimage' && mode !== 'rev2')) {
  console.error('usage: run-tests.ts <disposableTree> <preimage|rev2>');
  process.exit(2);
}

function read(rel: string): string {
  return fs.readFileSync(path.join(treeRoot, rel), 'utf8');
}

type MockRes = {
  statusCode: number;
  body: unknown;
  status: (code: number) => MockRes;
  json: (body: unknown) => MockRes;
};

function mockRes(): MockRes {
  const res: MockRes = {
    statusCode: 0,
    body: null,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(body: unknown) {
      res.body = body;
      return res;
    },
  };
  return res;
}

const fetchCalls: string[] = [];
const originalFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL) => {
  fetchCalls.push(String(input));
  return new Response('{}', { status: 200 });
}) as typeof fetch;

process.env.EXPO_PUBLIC_BACKEND_API_BASE = 'http://127.0.0.1:9';
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:9';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'synth-anon-not-a-real-key';
process.env.EXPO_PUBLIC_REST_API_BASE = 'http://127.0.0.1:9';

async function main(): Promise<void> {
  const results: Array<{ id: string; ok: boolean; detail: string }> = [];
  const check = async (id: string, fn: () => Promise<void> | void) => {
    try {
      await fn();
      results.push({ id, ok: true, detail: 'PASS' });
      console.log(`PASS ${id}`);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      results.push({ id, ok: false, detail });
      console.log(`FAIL ${id}: ${detail}`);
    }
  };

  const fintech = await import(pathToFileURL(path.join(treeRoot, 'src/services/fintech/WalletService.ts')).href);
  const server = await import(pathToFileURL(path.join(treeRoot, 'src/services/WalletService.ts')).href);
  const rest = await import(pathToFileURL(path.join(treeRoot, 'src/services/viGlobalWalletApi.ts')).href);
  const walletStub = await import(pathToFileURL(path.join(treeRoot, 'src/state/wallet.ts')).href);
  const controller = await import(pathToFileURL(path.join(treeRoot, 'src/controllers/WalletController.ts')).href);

  const phone = await fintech.transferVigTokensByPhone({
    senderPhone: '+420777111222',
    recipientPhone: '+420777333444',
    amountVig: 10,
    idempotencyKey: 'synth-p2p-key-01',
  }).catch((error: unknown) => ({ threw: error instanceof Error ? error.message : String(error) }));

  let serverOut: unknown = null;
  let serverThrow: string | null = null;
  try {
    serverOut = await server.transferVIG({ fromUserId: 'synth-sender', toUserId: 'synth-receiver', amountVIG: 10 });
  } catch (error) {
    serverThrow = error instanceof Error ? error.message : String(error);
  }
  const restOut = await rest.transferVIG('synth-receiver', 10).catch((error: unknown) => ({
    threw: error instanceof Error ? error.message : String(error),
  }));

  const http = mockRes();
  await controller.postTransfer(
    { authUserId: 'synth-sender', body: { toUserId: 'synth-receiver', amountVIG: 10 } },
    http,
  );

  const screen = read('src/screens/WalletTopUpScreen.tsx');

  const observed = {
    mode,
    suite: 'focused-source',
    phone,
    serverOut,
    serverThrow,
    restOut,
    httpStatus: http.statusCode,
    httpBody: http.body,
    fetchCalls,
    restCalls: (globalThis as { __p2pRest?: unknown[] }).__p2pRest ?? [],
    prismaCalls: (globalThis as { __p2pPrisma?: number }).__p2pPrisma ?? 0,
    receiptWrites: (globalThis as { __p2pReceiptWrites?: number }).__p2pReceiptWrites ?? 0,
    walletOpsCalls: Array.isArray(walletStub.calls) ? walletStub.calls : [],
    ledgerPersistence: 'NOT_PROVEN',
  };
  console.log(JSON.stringify(observed, null, 2));

  if (mode === 'preimage') {
    await check('RED_preimage_http_not_503_not_available', () => {
      const body = http.body as { success?: boolean; code?: string } | null;
      assert.equal(http.statusCode === 503 && body?.code === 'NOT_AVAILABLE', false);
    });
    await check('RED_preimage_network_or_prisma_observed', () => {
      const touched =
        fetchCalls.length > 0 ||
        observed.restCalls.length > 0 ||
        observed.prismaCalls > 0 ||
        observed.walletOpsCalls.length > 0 ||
        serverThrow !== null;
      assert.equal(touched, true);
    });
    await check('RED_preimage_ui_not_disabled_prop', () => {
      assert.doesNotMatch(screen, /disabled=\{P2P_SEND_DISABLED\}/);
    });
  } else {
    await check('GREEN_http_503_not_available', () => {
      assert.equal(http.statusCode, 503);
      assert.deepEqual(http.body, {
        success: false,
        error: 'P2P transfer is temporarily unavailable.',
        code: 'NOT_AVAILABLE',
      });
    });
    await check('GREEN_no_prisma_or_network', () => {
      assert.equal(fetchCalls.length, 0);
      assert.equal(observed.restCalls.length, 0);
      assert.equal(observed.prismaCalls, 0);
      assert.equal(observed.receiptWrites, 0);
      assert.equal(observed.walletOpsCalls.length, 0);
      assert.equal(serverThrow, null);
      assert.equal((serverOut as { code?: string }).code, 'NOT_AVAILABLE');
      assert.equal((phone as { code?: string }).code, 'not_available');
      assert.equal((restOut as { error?: string }).error, 'NOT_AVAILABLE');
    });
    await check('GREEN_ui_disabled_prop', () => {
      assert.match(screen, /disabled=\{P2P_SEND_DISABLED\}/);
      assert.match(screen, /accessibilityState=\{\{ disabled: true \}\}/);
      assert.match(screen, /Chuyển tiền P2P tạm thời chưa khả dụng/);
      assert.doesNotMatch(screen, /setP2pVisible\(true\)/);
      assert.doesNotMatch(screen, /transferVigTokensByPhone/);
      assert.doesNotMatch(screen, /Chuyển thành công/);
    });
  }

  console.log('LEDGER_PERSISTENCE=NOT_PROVEN');
  const failed = results.filter((row) => !row.ok);
  console.log(JSON.stringify({
    suite: 'focused-source',
    mode,
    caseCount: results.length,
    passed: results.length - failed.length,
    failed: failed.length,
    results,
  }, null, 2));
  if (failed.length > 0) process.exit(1);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => {
    globalThis.fetch = originalFetch;
  });
