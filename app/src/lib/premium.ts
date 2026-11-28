/** Mirrors CoverPool.quotePremium: ceil(cover * rateBps * duration / (365 days * 10,000)). */
export const YEAR = 365n * 86_400n;
export const BPS = 10_000n;

export function quotePremium(cover: bigint, rateBps: bigint, duration: bigint): bigint {
  const num = cover * rateBps * duration;
  const den = YEAR * BPS;
  return num === 0n ? 0n : (num + den - 1n) / den;
}
