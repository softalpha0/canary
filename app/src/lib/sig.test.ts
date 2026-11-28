import { describe, expect, it } from "vitest";
import { SIG_BYTES, parseSignature } from "./sig";

const good = "ab".repeat(SIG_BYTES);

describe("parseSignature (4,627-byte ML-DSA-87 signature)", () => {
  it("accepts exactly 4,627 bytes, with or without 0x, ignoring whitespace", () => {
    expect(parseSignature(`0x${good}`)).toEqual({ ok: true, hex: `0x${good}` });
    expect(parseSignature(`  ${good.slice(0, 100)}\n${good.slice(100)} `)).toEqual({ ok: true, hex: `0x${good}` });
    expect(parseSignature(`0X${good.toUpperCase()}`)).toEqual({ ok: true, hex: `0x${good}` });
  });
  it("rejects a wrong length and says how long it was", () => {
    const r = parseSignature(`0x${good}ab`);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("got 4,628");
    expect(parseSignature(good.slice(2)).ok).toBe(false);
  });
  it("rejects non-hex, odd length and empty input", () => {
    expect(parseSignature("0xzz").ok).toBe(false);
    expect(parseSignature("abc").ok).toBe(false);
    expect(parseSignature("").ok).toBe(false);
  });
});
