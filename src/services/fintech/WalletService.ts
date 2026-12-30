import { getVioCreditsLabel } from '../../core/monetization/vioDisplayLabels';

export type P2PTransferResult =
  | Readonly<{
      ok: true;
      transferId: string;
      senderPhone: string;
      recipientPhone: string;
      amountVig: number;
      createdAtIso: string;
    }>
  | Readonly<{
      ok: false;
      code:
        | 'invalid_input'
        | 'self_transfer_not_allowed'
        | 'insufficient_balance'
        | 'not_available'
        | 'service_unavailable'
        | 'server_error';
      messageVi: string;
    }>;

export const P2P_NOT_AVAILABLE: Extract<P2PTransferResult, { ok: false }> = {
  ok: false,
  code: 'not_available',
  messageVi: 'Chuyển tiền P2P hiện chưa khả dụng.',
};

function normalizePhone(raw: string): string {
  return raw.trim().replace(/\s+/g, '').replace(/[^\d+]/g, '');
}

/**
 * Owner decision: P2P is fail-closed. Do not call Supabase RPC, walletOps,
 * or any backend until Firebase UID is bound to the wallet owner and a
 * reconcilable ledger/receipt exists.
 */
export async function transferVigTokensByPhone(params: Readonly<{
  senderPhone: string;
  recipientPhone: string;
  amountVig: number;
  idempotencyKey: string;
}>): Promise<P2PTransferResult> {
  const senderPhone = normalizePhone(params.senderPhone);
  const recipientPhone = normalizePhone(params.recipientPhone);
  const amountVig = Math.floor(params.amountVig);
  const idempotencyKey = params.idempotencyKey.trim();
  if (senderPhone.length < 8 || recipientPhone.length < 8 || amountVig <= 0 || idempotencyKey.length < 8) {
    return {
      ok: false,
      code: 'invalid_input',
      messageVi: `Thông tin chuyển ${getVioCreditsLabel()} không hợp lệ.`,
    };
  }
  if (senderPhone === recipientPhone) {
    return {
      ok: false,
      code: 'self_transfer_not_allowed',
      messageVi: `Không thể tự chuyển ${getVioCreditsLabel()} cho chính bạn.`,
    };
  }

  return P2P_NOT_AVAILABLE;
}
