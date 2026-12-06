/** `GET /api/loyalty/credits/{customerId}` → `{ balance, entries }` (Foundry's platform ledger, newest first, 50 at most). */
export interface LoyaltyBalance {
  balance: number;
  entries: LoyaltyLedgerEntry[];
}

/** One ledger line. Amounts are in the store's currency units as Foundry stores them (see ask in docs/v2/13). */
export interface LoyaltyLedgerEntry {
  id: string;
  ownerId: string;
  type: string; // 'adjustment' | 'purchase' | 'referral' | 'second_sight' | 'redemption' | …
  amount: number; // positive = earned, negative = spent
  balanceAfter: number;
  reason: string | null;
  ref: string | null;
  currency: string | null;
  createdAt: string;
}

export interface IssueCreditPayload {
  amount: number;
  reason: string;
  type: 'manual' | 'second_sight' | 'referral';
}
