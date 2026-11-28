import { describe, expect, it } from "vitest";
import { quotePremium, YEAR } from "./premium";

const QOR = 10n ** 18n;

describe("quotePremium mirrors CoverPool.quotePremium (mulDiv, rounding up)", () => {
  it("one year at 1% of 10 QOR is exactly 0.1 QOR", () => {
    expect(quotePremium(10n * QOR, 100n, YEAR)).toBe(QOR / 10n);
  });
  it("test pool: 1 QOR for 10 minutes at 20%/yr", () => {
    // 1e18 * 2000 * 600 / (31_536_000 * 10_000) = 3_805_175_038_051.75… → ceil
    expect(quotePremium(QOR, 2000n, 600n)).toBe(3_805_175_038_052n);
  });
  it("rounds any remainder up, never down", () => {
    expect(quotePremium(1n, 1n, 1n)).toBe(1n);
  });
  it("is zero when the rate or amount is zero", () => {
    expect(quotePremium(0n, 100n, YEAR)).toBe(0n);
    expect(quotePremium(QOR, 0n, YEAR)).toBe(0n);
  });
});
