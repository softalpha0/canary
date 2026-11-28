import { describe, expect, it } from "vitest";
import { policyStatus, requestStatus, type PolicyData } from "./policy";

const p: PolicyData = { owner: "0x0000000000000000000000000000000000000001", coverAmount: 1n, start: 100n, expiry: 200n, released: false, paid: false };
const alive = { dead: false, deadAt: 0n, claimWindow: 50n, settled: false };

describe("policyStatus mirrors claimPayout / expire eligibility", () => {
  it("alive: active until expiry, then expirable", () => {
    expect(policyStatus(p, alive, 150n)).toBe("active");
    expect(policyStatus(p, alive, 200n)).toBe("expirable");
    expect(policyStatus({ ...p, released: true }, alive, 250n)).toBe("expired");
  });
  it("dead while active: claimable inside the window, lapsed after", () => {
    const dead = { ...alive, dead: true, deadAt: 150n };
    expect(policyStatus(p, dead, 160n)).toBe("claimable");
    expect(policyStatus(p, dead, 200n)).toBe("claimable");
    expect(policyStatus(p, dead, 201n)).toBe("lapsed");
    expect(policyStatus(p, { ...dead, settled: true }, 160n)).toBe("lapsed");
    expect(policyStatus({ ...p, paid: true }, dead, 160n)).toBe("paid");
  });
  it("death exactly at expiry is not covered (deadAt < expiry required)", () => {
    expect(policyStatus(p, { ...alive, dead: true, deadAt: 200n }, 210n)).toBe("expirable");
  });
});

describe("requestStatus", () => {
  const r = { owner: p.owner, shares: 1n, unlockAt: 100n, closed: false };
  it("cooling → ready → closed", () => {
    expect(requestStatus(r, 99n)).toBe("cooling");
    expect(requestStatus(r, 100n)).toBe("ready");
    expect(requestStatus({ ...r, closed: true }, 100n)).toBe("closed");
  });
});
