import { bytesToHex, keccak256, toBytes } from "viem";
import { describe, expect, it } from "vitest";
import { MODE_QOREX, MODE_RAW, QOREX_PREFIX, pqMessage } from "./pq.js";

// Must equal PQAuth.message(d, mode) in contracts/src/lib/PQAuth.sol (test_messageQoreX_isPrefixedLowercaseHex),
// and what QoreX signArbitrary signs for a 0x-hex string (SPIKES S3 Track A).
describe("pqMessage matches PQAuth.message", () => {
  const d = keccak256(toBytes("Canary spike S3 track A"));
  it("RAW is the 32 digest bytes", () => {
    expect(bytesToHex(pqMessage(d, MODE_RAW))).toBe(d);
  });
  it("QOREX is the prefix followed by the lowercase 0x-hex digest (99 bytes)", () => {
    const m = pqMessage(d.toUpperCase().replace("0X", "0x") as `0x${string}`, MODE_QOREX);
    expect(new TextDecoder().decode(m)).toBe(`${QOREX_PREFIX}${d.toLowerCase()}`);
    expect(m.length).toBe(99);
  });
  it("rejects unknown modes", () => {
    expect(() => pqMessage(d, 2)).toThrow();
  });
});
