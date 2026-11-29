import { hexToString, keccak256, toBytes } from "viem";
import { describe, expect, it } from "vitest";
import { MODE_QOREX, MODE_RAW, pqMessage } from "./pqmessage";
import { parseQorexSignature } from "./qorex";

const d = keccak256(toBytes("Canary spike S3 track A"));

describe("pqMessage mirrors PQAuth.message", () => {
  it("RAW = digest", () => expect(pqMessage(d, MODE_RAW)).toBe(d));
  it("QOREX = prefix + lowercase 0x-hex digest (99 bytes)", () => {
    const m = pqMessage(d, MODE_QOREX);
    expect(hexToString(m)).toBe(`qorechain-msg-v1|qorechain-diana|${d}`);
    expect((m.length - 2) / 2).toBe(99);
  });
});

describe("parseQorexSignature (shape observed in SPIKES S3 Track A)", () => {
  const sig = new Uint8Array(4627).fill(7);
  const b64 = btoa(String.fromCharCode(...sig));
  it("takes the ML-DSA part from ret.pq.signature (base64), not the classical one", () => {
    const hex = parseQorexSignature({ signatureType: "ml-dsa-87-hybrid", signature: "classical==", pq: { algorithmId: 1, signature: b64 } });
    expect((hex.length - 2) / 2).toBe(4627);
    expect(hex.slice(0, 6)).toBe("0x0707");
  });
  it("rejects a response without a 4,627-byte ML-DSA signature", () => {
    expect(() => parseQorexSignature({ signature: "abc" })).toThrow(/ML-DSA/);
    expect(() => parseQorexSignature({ pq: { algorithmId: 1, signature: btoa("short") } })).toThrow(/4,627/);
  });
});
