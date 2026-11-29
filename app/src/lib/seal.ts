/**
 * QoreSeal sealed policy notes (plan P1, D-016): the buyer's note is encrypted in the browser with ML-KEM-1024
 * (FIPS 203, @qorechain/qoreseal, ML-KEM-only mode) to the policy owner's KEM key from the chain's registry. Only
 * keccak256(envelope) goes on-chain, as the policy's noteHash. The envelope text is kept in this browser and can be
 * copied; the owner opens it with `pnpm seal:open --account <name> --envelope …` (scripts/seal.ts, key from .env).
 * The QoreSeal code is loaded on first use (it brings ML-KEM).
 */
import { keccak256, type Hex } from "viem";
import { config } from "../config";

/** Shared with scripts/seal.ts. */
export const NOTE_PURPOSE = "canary-policy-note";
export const MAX_NOTE_LENGTH = 500;

/** The owner's registered ML-KEM-1024 key, or null when there is none. */
export async function fetchOwnerKemKey(owner: string): Promise<Uint8Array | null> {
  const { fetchKemKey } = await import("@qorechain/qoreseal/network");
  const r = await fetchKemKey({ rest: config.rest, address: owner });
  return r.registered && r.publicKey && r.publicKey.length === 1568 ? r.publicKey : null;
}

/** Seal `note` to an ML-KEM-1024 public key. Returns the envelope text and the hash that goes on-chain. */
export async function sealNote(mlkemPublicKey: Uint8Array, note: string, chainId = config.cosmosChainId): Promise<{ text: string; hash: Hex }> {
  const { seal, envelopeToText } = await import("@qorechain/qoreseal");
  const envelope = seal({ chainId, purpose: NOTE_PURPOSE, recipients: [{ mlkemPublicKey }], plaintext: new TextEncoder().encode(note), mode: "mlkem" });
  return { text: envelopeToText(envelope), hash: keccak256(envelope) };
}

/** The on-chain noteHash of an envelope text (to check a stored envelope against the policy). */
export async function noteHashOf(text: string): Promise<Hex> {
  const { envelopeFromText } = await import("@qorechain/qoreseal");
  return keccak256(envelopeFromText(text));
}

const key = (hash: string) => `canary:note:${hash.toLowerCase()}`;
export const storeNote = (hash: string, text: string) => {
  try {
    localStorage.setItem(key(hash), text);
  } catch {
    /* storage full or disabled: the hash is still on-chain */
  }
};
export const loadNote = (hash: string): string | null => {
  try {
    return localStorage.getItem(key(hash));
  } catch {
    return null;
  }
};

/** "qoreseal:UVNF…Wn58ji0T": enough to recognise the envelope without a wall of ciphertext. */
export function shortEnvelope(text: string): string {
  return text.length <= 48 ? text : `${text.slice(0, 24)}…${text.slice(-12)}`;
}
