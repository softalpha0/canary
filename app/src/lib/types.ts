import type { Address, Hex } from "viem";

/** Shape of deployments/testnet.json, written by scripts/deploy.ts (scripts/lib/deployments.ts). */
export interface Deployment {
  network: string;
  cosmosChainId: string;
  evmChainId: number;
  deployedAt: string;
  deployer: Address;
  msgMode: number;
  deployBlock: string;
  registry: Address;
  registryTx: Hex;
  /** canaryId → pool address */
  pools: Record<string, Address>;
  poolInfo: Record<
    string,
    { address: Address; canaryId: number; label: string; tx: Hex; block: string; config: Record<string, string | number> }
  >;
  canaries: { id: number; address: Address; isTest: boolean; label: string; msg: string; dst: string }[];
  realPoolRegistry?: Address;
  previous?: { retiredAt: string; reason: string; registry: Address; testPool: Address }[];
}
