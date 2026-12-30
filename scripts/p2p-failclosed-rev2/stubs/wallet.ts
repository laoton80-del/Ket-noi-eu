export const calls: Array<Record<string, unknown>> = [];
export async function callWalletOps(payload: Record<string, unknown>) {
  calls.push({ kind: 'callWalletOps', payload });
  throw new Error('unknown_wallet_op');
}
export async function syncWalletFromServer() {
  calls.push({ kind: 'syncWalletFromServer' });
}
export function applyRestApiVigBalance(balance: number) {
  calls.push({ kind: 'applyRestApiVigBalance', balance });
}
