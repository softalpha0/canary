/**
 * Small typed wrapper over the QoreX extension's `window.qorex.native` (plan 06 §Stack).
 * Only calls observed working in SPIKE S3 (docs/SPIKES.md): `enable(chainId)`, `getKey(chainId) → { bech32Address }`,
 * and `signArbitrary(chainId, bech32, data)` → `{ pq: { algorithmId: 1, signature: <base64 ML-DSA-87, 4,627 bytes> }, … }`.
 * QoreX signs "qorechain-msg-v1|<chainId>|" ‖ data, which pools in msgMode QOREX verify (D-015).
 */
import { bytesToHex, type Hex } from "viem";

export interface QorexNative {
  enable(chainId: string): Promise<unknown>;
  getKey(chainId: string): Promise<{ bech32Address: string }>;
  signArbitrary?: (chainId: string, signer: string, data: string | Uint8Array) => Promise<unknown>;
}

declare global {
  interface Window {
    qorex?: { native?: QorexNative };
  }
}

export function getQorex(): QorexNative | null {
  const n = typeof window === "undefined" ? undefined : window.qorex?.native;
  return n && typeof n.enable === "function" && typeof n.getKey === "function" ? n : null;
}

/** Ask QoreX to connect and return the active account's qor1 address. */
export async function connectQorex(chainId: string): Promise<string> {
  const q = getQorex();
  if (!q) throw new Error("QoreX extension not found. Install and enable it, then reload this page.");
  await q.enable(chainId);
  const key = await q.getKey(chainId);
  if (!key?.bech32Address) throw new Error("QoreX returned no account. Unlock QoreX and select an account, then retry.");
  return key.bech32Address;
}

/** The ML-DSA-87 part of a signArbitrary result as 0x-hex (ret.pq.signature; ret.signature is the classical one). */
export function parseQorexSignature(ret: unknown): Hex {
  const pq = (ret as { pq?: { signature?: unknown } } | null)?.pq;
  if (!pq || typeof pq.signature !== "string") throw new Error("QoreX returned no ML-DSA signature. Update QoreX, then retry.");
  const bytes = Uint8Array.from(atob(pq.signature), (c) => c.charCodeAt(0));
  if (bytes.length !== 4627) throw new Error(`QoreX returned a ${bytes.length}-byte signature, expected 4,627. Retry, or sign with the Canary CLI.`);
  return bytesToHex(bytes);
}

/** Sign an action digest with QoreX: the digest goes in as a lowercase 0x-hex string (matches PQAuth MODE_QOREX). */
export async function signDigestWithQorex(chainId: string, qor1: string, digest: Hex): Promise<Hex> {
  const q = getQorex();
  if (!q?.signArbitrary) throw new Error("This QoreX version can't sign messages (no signArbitrary). Update QoreX, or sign with the Canary CLI.");
  return parseQorexSignature(await q.signArbitrary(chainId, qor1, digest.toLowerCase()));
}
