import { deriveSealKeys, envelopeFromText, open } from "@qorechain/qoreseal";
import { keccak256 } from "viem";
import { describe, expect, it } from "vitest";
import { NOTE_PURPOSE, noteHashOf, sealNote } from "./seal";

// A throwaway BIP-39 test mnemonic (not an account in this project).
const MNEMONIC = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";

describe("QoreSeal policy notes", () => {
  const keys = deriveSealKeys({ mnemonic: MNEMONIC });

  it("seals in the browser and opens with the owner's keys (what `pnpm seal:open` does)", async () => {
    const { text, hash } = await sealNote(keys.mlkemPublicKey, "cold wallet bc1q… — call Ada if this pays out", "qorechain-diana");
    expect(text.startsWith("qoreseal:")).toBe(true);
    const env = envelopeFromText(text);
    expect(hash).toBe(keccak256(env));
    const plain = open({ chainId: "qorechain-diana", purpose: NOTE_PURPOSE, envelope: env, keys });
    expect(new TextDecoder().decode(plain)).toBe("cold wallet bc1q… — call Ada if this pays out");
  });

  it("the hash on-chain identifies exactly this envelope", async () => {
    const a = await sealNote(keys.mlkemPublicKey, "same text", "qorechain-diana");
    const b = await sealNote(keys.mlkemPublicKey, "same text", "qorechain-diana");
    expect(a.hash).not.toBe(b.hash); // fresh encapsulation each time
    expect(await noteHashOf(a.text)).toBe(a.hash);
  });

  it("a different key can't open it", async () => {
    const other = deriveSealKeys({ mnemonic: MNEMONIC, index: 1 });
    const { text } = await sealNote(keys.mlkemPublicKey, "secret", "qorechain-diana");
    expect(() => open({ chainId: "qorechain-diana", purpose: NOTE_PURPOSE, envelope: envelopeFromText(text), keys: other })).toThrow();
  });
});
