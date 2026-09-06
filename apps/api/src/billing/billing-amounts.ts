/** Fixed EUR top-up amounts (cents) offered in Checkout / manual request. */
export const WALLET_TOPUP_AMOUNTS_CENTS = [2500, 5000, 10000, 25000, 50000] as const;

export function isAllowedWalletTopupAmount(amountCents: number): boolean {
  return (WALLET_TOPUP_AMOUNTS_CENTS as readonly number[]).includes(amountCents);
}
