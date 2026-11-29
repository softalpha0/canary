/**
 * Chain reads: one viem public client for the app (no multicall: Multicall3 is not verified on chain 9800,
 * so reads are plain eth_calls). Precompile ABIs as used and proven in SPIKES S1–S3.
 */
import { createPublicClient, http, parseAbi, type Address, type Hex } from "viem";
import { config, qoreTestnet } from "../config";

export const publicClient = createPublicClient({ chain: qoreTestnet, transport: http(config.evmRpc, { retryCount: 3 }) });

export const pqcAbi = parseAbi([
  "function pqcKeyStatus(address account) view returns (bool registered, uint8 algorithmId, bytes pubkey, bool possessionProven)",
  "function pqcVerify(bytes pubkey, bytes signature, bytes message) view returns (bool valid)",
]);

export interface KeyStatus {
  registered: boolean;
  algorithmId: number;
  pubkey: Hex;
  proven: boolean;
  /** registered && ML-DSA-87 (algorithm 1) && proven: what PQAuth.ownerKey requires. */
  usable: boolean;
}

export async function readKeyStatus(account: Address): Promise<KeyStatus> {
  const [registered, algorithmId, pubkey, proven] = await publicClient.readContract({
    address: config.precompiles.pqcKeyStatus,
    abi: pqcAbi,
    functionName: "pqcKeyStatus",
    args: [account],
  });
  return { registered, algorithmId, pubkey, proven, usable: registered && algorithmId === 1 && proven && (pubkey.length - 2) / 2 === 2592 };
}

/** eth_call to pqcVerify: no window or gas needed (plan 06 step 4). `message` = raw 32-byte digest in MODE_RAW. */
export async function pqcVerifyCall(pubkey: Hex, signature: Hex, message: Hex): Promise<boolean> {
  return publicClient.readContract({
    address: config.precompiles.pqcVerify,
    abi: pqcAbi,
    functionName: "pqcVerify",
    args: [pubkey, signature, message],
  });
}

/** The QoreChain SDK, loaded on first use (its Cosmos dependencies are large; first paint doesn't need them). */
export const loadSdk = () => import("@qorechain/sdk");

/** EVM authorisation window over REST (@qorechain/sdk fetchEvmWindow; safe to poll, `found: false` if none). */
export const readWindow = async (qor1: string) => (await loadSdk()).fetchEvmWindow({ rest: config.rest, address: qor1 });

/** Native-lane PQC status (@qorechain/sdk fetchPqcStatus). */
export const readPqcStatus = async (qor1: string) => (await loadSdk()).fetchPqcStatus({ rest: config.rest, address: qor1 });

/** EIP-1559 fees with the network's floor of 0.1 uqor/gas (= 1e11 wei), same rule as scripts/lib/evm.ts. */
export async function fees() {
  const f = await publicClient.estimateFeesPerGas();
  const floor = 100_000_000_000n;
  return {
    maxFeePerGas: f.maxFeePerGas < floor ? floor * 2n : f.maxFeePerGas,
    maxPriorityFeePerGas: f.maxPriorityFeePerGas ?? 0n,
  };
}

/** gas = eth_estimateGas × 1.25 (the chain charges ≥ 50% of the limit: SPIKES S2, DECISIONS D-004). */
export const padGas = (estimate: bigint) => (estimate * 125n) / 100n;
/** Used only if estimation fails (plan 06 §5). */
export const FALLBACK_GAS = 600_000n;
