import { defineChain, type Address } from "viem";
import { deployment } from "./generated/deployment";

/**
 * Single source of app config (AGENT_BRIEF §6, plan 06 §Config): network values from VITE_ env vars with the
 * testnet defaults, contract addresses from deployments/testnet.json (copied into src/generated/ by the prebuild).
 */
const env = (name: string, fallback: string): string => {
  const v = (import.meta.env as Record<string, string | undefined>)[name];
  return v === undefined || v === "" ? fallback : v;
};

export const config = {
  cosmosChainId: env("VITE_CHAIN_ID", "qorechain-diana"),
  evmChainId: Number(env("VITE_EVM_CHAIN_ID", "9800")),
  evmRpc: env("VITE_EVM_RPC_URL", "https://evm-testnet.qore.host"),
  /** QoreChain REST via the same-origin /qore-rest proxy (the REST API sends no CORS headers; vite.config.ts, vercel.json). */
  rest: env("VITE_REST_URL", typeof window === "undefined" ? "https://api-testnet.qore.host" : `${window.location.origin}/qore-rest`),
  explorer: env("VITE_EXPLORER_URL", "https://explore.qore.network"),
  repoUrl: env("VITE_REPO_URL", "https://github.com/softalpha0/canary"),
  /** Set once the demo video is uploaded. */
  videoUrl: env("VITE_VIDEO_URL", "https://youtu.be/1gQ1WEMfLyo"),
  /** Polling interval for live state (plan 06 §Live updates: the page must turn red within 5 s). */
  pollMs: 5_000,
  precompiles: {
    pqcVerify: "0x0000000000000000000000000000000000000a01" as Address,
    pqcKeyStatus: "0x0000000000000000000000000000000000000a02" as Address,
  },
  deployment,
  /** PQ message mode of the deployed pools (DECISIONS D-001: RAW, Track B signing). */
  msgMode: deployment?.msgMode ?? 0,
} as const;

export const qoreTestnet = defineChain({
  id: config.evmChainId,
  name: "QoreChain Testnet",
  nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 },
  rpcUrls: { default: { http: [config.evmRpc] } },
  blockExplorers: { default: { name: "QoreChain Explorer", url: config.explorer } },
  testnet: true,
});

export interface PoolRef {
  id: number;
  address: Address;
  canaryId: number;
  label: string;
}

/** Pools by id (id == canaryId: 0 = real canary, 1 = test canary). Empty until deployed. */
export const pools: PoolRef[] = deployment
  ? Object.values(deployment.poolInfo)
      .map((p) => ({ id: p.canaryId, address: p.address, canaryId: p.canaryId, label: p.label }))
      .sort((a, b) => a.id - b.id)
  : [];

/** Every contract a scoped window must list for Canary to work. */
export const canaryTargets: Address[] = deployment ? [deployment.registry, ...pools.map((p) => p.address)] : [];

export const isDeployed = deployment !== null;
