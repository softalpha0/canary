/**
 * In-browser canary re-derivation (plan 04, plan 06 /canary/:id): RFC 9380 hash_to_curve,
 * suite secp256k1_XMD:SHA-256_SSWU_RO_, with Canary's DST. Same code as scripts/lib/canary.ts
 * (API checked against @noble/curves 2.4.0: secp256k1_hasher.hashToCurve(msg, { DST })).
 */
import { secp256k1_hasher } from "@noble/curves/secp256k1.js";
import { getAddress, hexToBytes, keccak256, type Address, type Hex } from "viem";
import { bech32Encode } from "./bech32";

export interface DerivedCanary {
  x: Hex;
  y: Hex;
  pubkey: Hex;
  address: Address;
  qor: string;
}

export function deriveCanary(msg: string, dst: string): DerivedCanary {
  const p = secp256k1_hasher.hashToCurve(new TextEncoder().encode(msg), { DST: dst }).toAffine();
  const x = p.x.toString(16).padStart(64, "0");
  const y = p.y.toString(16).padStart(64, "0");
  const address = getAddress(`0x${keccak256(`0x${x}${y}`).slice(-40)}`);
  return { x: `0x${x}`, y: `0x${y}`, pubkey: `0x04${x}${y}`, address, qor: bech32Encode("qor", hexToBytes(address)) };
}
