/**
 * Small typed wrapper over the QoreX extension's `window.qorex.native` (plan 06 §Stack).
 * Only the calls observed working in SPIKE S3 (docs/SPIKES.md, spike page scripts/spikes/browser/index.html):
 * `enable(chainId)`, `getKey(chainId) → { bech32Address }`, and the presence of `signArbitrary`.
 * Signing through QoreX (Track A) is NOT used: no encoding was proven, so the pools run msgMode RAW and the app
 * signs with Track B (DECISIONS D-001).
 */
export interface QorexNative {
  enable(chainId: string): Promise<unknown>;
  getKey(chainId: string): Promise<{ bech32Address: string }>;
  signArbitrary?: (...args: unknown[]) => Promise<unknown>;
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
