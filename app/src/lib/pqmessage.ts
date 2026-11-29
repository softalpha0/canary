/**
 * The exact bytes pqcVerify checks for a digest, per pool msgMode (contracts/src/lib/PQAuth.sol `message`):
 *   RAW (0):   the 32 digest bytes (Canary CLI, Track B)
 *   QOREX (1): utf8("qorechain-msg-v1|qorechain-diana|" + lowercase 0x-hex digest) — what QoreX signArbitrary signs
 *              when given the digest as a 0x-hex string (SPIKES S3 Track A, D-015)
 */
import { toBytes, toHex, type Hex } from "viem";

export const MODE_RAW = 0;
export const MODE_QOREX = 1;
export const QOREX_PREFIX = "qorechain-msg-v1|qorechain-diana|";

export function pqMessage(digest: Hex, mode: number): Hex {
  if (mode === MODE_RAW) return digest;
  if (mode === MODE_QOREX) return toHex(toBytes(QOREX_PREFIX + digest.toLowerCase()));
  throw new Error(`Unknown msgMode ${mode}`);
}
