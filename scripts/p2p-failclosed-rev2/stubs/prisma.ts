export function getPrisma() {
  const g = globalThis as { __p2pPrisma?: number; __p2pReceiptWrites?: number };
  g.__p2pPrisma = (g.__p2pPrisma ?? 0) + 1;
  return {
    wallet: {
      findUnique: async () => {
        g.__p2pPrisma = (g.__p2pPrisma ?? 0) + 1;
        return { id: 'w', userId: 'u', balanceVIG: 100, lockedBalanceVIG: 0 };
      },
    },
    $transaction: async () => {
      g.__p2pReceiptWrites = (g.__p2pReceiptWrites ?? 0) + 1;
      throw new Error('prisma_transaction_should_not_run');
    },
  };
}
