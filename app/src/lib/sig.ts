import type { Hex } from "viem";

/** ML-DSA-87 sizes (PQAuth.sol: SIG_LENGTH, PUBKEY_LENGTH). */
export const SIG_BYTES = 4627;
export const PUBKEY_BYTES = 2592;

export type ParsedSig = { ok: true; hex: Hex } | { ok: false; reason: string };

/** Validate a pasted ML-DSA-87 signature: hex (0x optional, whitespace ignored), exactly 4,627 bytes. */
export function parseSignature(input: string): ParsedSig {
  const s = input.replace(/\s+/g, "").replace(/^0x/i, "");
  if (s.length === 0) return { ok: false, reason: "Paste the signature printed by pnpm pq:sign." };
  if (!/^[0-9a-fA-F]*$/.test(s)) return { ok: false, reason: "That is not hex. Paste only the line pnpm pq:sign printed (it starts with 0x)." };
  if (s.length % 2 !== 0) return { ok: false, reason: "Odd number of hex characters: part of the signature is missing. Copy the whole line again." };
  const bytes = s.length / 2;
  if (bytes !== SIG_BYTES) {
    return {
      ok: false,
      reason: `Expected ${SIG_BYTES.toLocaleString("en-US")} bytes (${(SIG_BYTES * 2).toLocaleString("en-US")} hex characters); got ${bytes.toLocaleString("en-US")}. Copy the whole line again.`,
    };
  }
  return { ok: true, hex: `0x${s.toLowerCase()}` };
}
