export async function restApiFetchJson(path: string, init: unknown) {
  const g = globalThis as { __p2pRest?: unknown[] };
  g.__p2pRest = g.__p2pRest ?? [];
  g.__p2pRest.push({ path, init });
  return {
    ok: true,
    status: 200,
    data: {
      senderWalletId: 's',
      receiverWalletId: 'r',
      amountVIG: 1,
      feeVIG: 0,
      senderTransactionId: 'tx-s',
      receiverTransactionId: 'tx-r',
      balanceVIG: 90,
      walletId: 'w',
    },
  };
}
