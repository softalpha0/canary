import { describe as suite, expect, it } from "vitest";
import { byNewest, describe, pageRanges, type FeedItem } from "./activity";

suite("pageRanges respects the RPC's 10,000-block eth_getLogs cap (SPIKES S5)", () => {
  it("splits inclusively and never exceeds the step", () => {
    const r = pageRanges(100n, 25_099n);
    expect(r).toEqual([
      [100n, 10_099n],
      [10_100n, 20_099n],
      [20_100n, 25_099n],
    ]);
    for (const [a, b] of r) expect(b - a + 1n).toBeLessThanOrEqual(10_000n);
  });
  it("one range when the span is small; none when from > to", () => {
    expect(pageRanges(5n, 5n)).toEqual([[5n, 5n]]);
    expect(pageRanges(10n, 9n)).toEqual([]);
  });
});

suite("feed descriptions", () => {
  it("marks ML-DSA-authorised actions", () => {
    expect(describe("PayoutClaimed", { policyId: 0n, owner: "0x1", amount: 10n ** 18n })).toMatchObject({ pq: true, text: "claimed a 1 QOR payout (policy #0)" });
    expect(describe("Withdrawn", { requestId: 2n, owner: "0x1", assets: 5n * 10n ** 17n })?.pq).toBe(true);
    expect(describe("Deposited", { receiver: "0x1", assets: 10n ** 18n })?.pq).toBe(false);
  });
  it("names the canary that died and hides bookkeeping events", () => {
    expect(describe("CanaryDied", { id: 1n, reporter: "0x1", isTest: true })?.text).toMatch(/^TEST canary #1 died/);
    expect(describe("NonceUsed", {})).toBeNull();
  });
  it("sorts newest first", () => {
    const i = (block: bigint, logIndex: number) => ({ block, logIndex }) as FeedItem;
    expect([i(1n, 0), i(3n, 1), i(3n, 4), i(2n, 0)].sort(byNewest).map((x) => `${x.block}:${x.logIndex}`)).toEqual(["3:4", "3:1", "2:0", "1:0"]);
  });
});
