/** Live chain state, polled every 5 s (plan 06 §Live updates). */
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { Address } from "viem";
import { config, pools, type PoolRef } from "../config";
import { canaryRegistryAbi, coverPoolAbi } from "../generated/abis";
import { publicClient, readKeyStatus, readWindow } from "../lib/chain";
import type { PolicyData, RequestData } from "../lib/policy";

const live = { refetchInterval: config.pollMs, retry: 3, retryDelay: (n: number) => Math.min(1000 * 2 ** n, 8000) };

/** Current unix time in seconds, ticking every second. */
export function useNow(): bigint {
  const [now, setNow] = useState(() => BigInt(Math.floor(Date.now() / 1000)));
  useEffect(() => {
    const t = setInterval(() => setNow(BigInt(Math.floor(Date.now() / 1000))), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export interface CanaryState {
  id: number;
  addr: Address;
  isTest: boolean;
  deadAt: bigint;
  reporter: Address;
  label: string;
  phrase: string;
  dst: string;
  dead: boolean;
}

export function useCanaries() {
  const d = config.deployment;
  return useQuery({
    queryKey: ["canaries", d?.registry],
    enabled: !!d,
    ...live,
    queryFn: async (): Promise<CanaryState[]> =>
      Promise.all(
        d!.canaries.map(async ({ id }) => {
          const c = await publicClient.readContract({
            address: d!.registry,
            abi: canaryRegistryAbi,
            functionName: "getCanary",
            args: [BigInt(id)],
          });
          return { id, ...c, deadAt: BigInt(c.deadAt), dead: c.deadAt !== 0n };
        }),
      ),
  });
}

export interface PoolConfig {
  admin: Address;
  canaryId: bigint;
  msgMode: number;
  minDuration: bigint;
  maxDuration: bigint;
  cooldown: bigint;
  claimWindow: bigint;
  bountyBps: bigint;
  bountyCap: bigint;
  minDeposit: bigint;
  maxRateBps: bigint;
}

/** Immutables: read once. */
export function usePoolConfig(pool: PoolRef | undefined) {
  return useQuery({
    queryKey: ["poolConfig", pool?.address],
    enabled: !!pool,
    staleTime: Infinity,
    queryFn: async (): Promise<PoolConfig> => {
      const r = (f: NoArgView) => read(pool!.address, f);
      const [admin, canaryId, msgMode, minDuration, maxDuration, cooldown, claimWindow, bountyBps, bountyCap, minDeposit, maxRateBps] =
        await Promise.all([
          r("admin"),
          r("canaryId"),
          r("msgMode"),
          r("minDuration"),
          r("maxDuration"),
          r("cooldown"),
          r("claimWindow"),
          r("bountyBps"),
          r("bountyCap"),
          r("minDeposit"),
          r("maxRateBps"),
        ]);
      return {
        admin: admin as Address,
        canaryId: canaryId as bigint,
        msgMode: Number(msgMode),
        minDuration: BigInt(minDuration as bigint),
        maxDuration: BigInt(maxDuration as bigint),
        cooldown: BigInt(cooldown as bigint),
        claimWindow: BigInt(claimWindow as bigint),
        bountyBps: bountyBps as bigint,
        bountyCap: bountyCap as bigint,
        minDeposit: minDeposit as bigint,
        maxRateBps: maxRateBps as bigint,
      };
    },
  });
}

type NoArgView =
  | "admin" | "canaryId" | "msgMode" | "minDuration" | "maxDuration" | "cooldown" | "claimWindow" | "bountyBps"
  | "bountyCap" | "minDeposit" | "maxRateBps" | "totalAssets" | "activeCover" | "freeAssets" | "netAssets"
  | "totalShares" | "premiumRateBps" | "paused" | "settled" | "bountyPaid" | "policiesCount" | "requestsCount";

function read(address: Address, functionName: NoArgView): Promise<unknown> {
  return publicClient.readContract({ address, abi: coverPoolAbi, functionName } as never);
}

export interface PoolState {
  totalAssets: bigint;
  activeCover: bigint;
  freeAssets: bigint;
  netAssets: bigint;
  totalShares: bigint;
  premiumRateBps: bigint;
  paused: boolean;
  settled: boolean;
  bountyPaid: boolean;
  dead: boolean;
  deadAt: bigint;
  /** Assets per 1e18 shares. */
  sharePrice: bigint;
  utilisationBps: bigint;
}

export function usePoolState(pool: PoolRef | undefined) {
  return useQuery({
    queryKey: ["poolState", pool?.address],
    enabled: !!pool,
    ...live,
    queryFn: async (): Promise<PoolState> => {
      const a = pool!.address;
      const [totalAssets, activeCover, freeAssets, netAssets, totalShares, premiumRateBps, paused, settled, bountyPaid, death, sharePrice] =
        await Promise.all([
          read(a, "totalAssets"),
          read(a, "activeCover"),
          read(a, "freeAssets"),
          read(a, "netAssets"),
          read(a, "totalShares"),
          read(a, "premiumRateBps"),
          read(a, "paused"),
          read(a, "settled"),
          read(a, "bountyPaid"),
          publicClient.readContract({ address: a, abi: coverPoolAbi, functionName: "isDead" }),
          publicClient.readContract({ address: a, abi: coverPoolAbi, functionName: "toAssets", args: [10n ** 18n] }),
        ]);
      const ta = totalAssets as bigint;
      const ac = activeCover as bigint;
      return {
        totalAssets: ta,
        activeCover: ac,
        freeAssets: freeAssets as bigint,
        netAssets: netAssets as bigint,
        totalShares: totalShares as bigint,
        premiumRateBps: premiumRateBps as bigint,
        paused: paused as boolean,
        settled: settled as boolean,
        bountyPaid: bountyPaid as boolean,
        dead: death[0],
        deadAt: BigInt(death[1]),
        sharePrice,
        utilisationBps: ta === 0n ? 0n : (ac * 10_000n) / ta,
      };
    },
  });
}

export interface Position {
  shares: bigint;
  locked: bigint;
  value: bigint;
  requests: (RequestData & { id: bigint })[];
}

export function usePosition(pool: PoolRef | undefined, owner: Address | undefined) {
  return useQuery({
    queryKey: ["position", pool?.address, owner],
    enabled: !!pool && !!owner,
    ...live,
    queryFn: async (): Promise<Position> => {
      const a = pool!.address;
      const [shares, locked, count] = await Promise.all([
        publicClient.readContract({ address: a, abi: coverPoolAbi, functionName: "sharesOf", args: [owner!] }),
        publicClient.readContract({ address: a, abi: coverPoolAbi, functionName: "lockedShares", args: [owner!] }),
        read(a, "requestsCount") as Promise<bigint>,
      ]);
      const value = shares === 0n ? 0n : await publicClient.readContract({ address: a, abi: coverPoolAbi, functionName: "toAssets", args: [shares] });
      const all = await Promise.all(
        Array.from({ length: Number(count) }, (_, i) =>
          publicClient.readContract({ address: a, abi: coverPoolAbi, functionName: "requests", args: [BigInt(i)] }).then(
            ([o, s, u, closed]) => ({ id: BigInt(i), owner: o, shares: BigInt(s), unlockAt: BigInt(u), closed }),
          ),
        ),
      );
      return { shares, locked, value, requests: all.filter((r) => r.owner.toLowerCase() === owner!.toLowerCase()) };
    },
  });
}

export interface MyPolicy extends PolicyData {
  id: bigint;
  pool: PoolRef;
  /** keccak256 of the QoreSeal envelope sealed with the policy, or 0x0 (D-016). */
  noteHash: `0x${string}`;
}

/** The connected account's policies across both pools. */
export function useMyPolicies(owner: Address | undefined) {
  return useQuery({
    queryKey: ["policies", owner],
    enabled: !!owner && pools.length > 0,
    ...live,
    queryFn: async (): Promise<MyPolicy[]> => {
      const out: MyPolicy[] = [];
      for (const pool of pools) {
        const count = (await read(pool.address, "policiesCount")) as bigint;
        const ps = await Promise.all(
          Array.from({ length: Number(count) }, (_, i) =>
            publicClient.readContract({ address: pool.address, abi: coverPoolAbi, functionName: "policies", args: [BigInt(i)] }),
          ),
        );
        ps.forEach(([o, coverAmount, start, expiry, released, paid, noteHash], i) => {
          if (o.toLowerCase() === owner!.toLowerCase()) {
            out.push({ id: BigInt(i), pool, owner: o, coverAmount: BigInt(coverAmount), start: BigInt(start), expiry: BigInt(expiry), released, paid, noteHash });
          }
        });
      }
      return out;
    },
  });
}

export function useKeyStatus(account: Address | undefined) {
  return useQuery({ queryKey: ["keyStatus", account], enabled: !!account, ...live, queryFn: () => readKeyStatus(account!) });
}

export function useWindow(qor1: string | undefined) {
  return useQuery({ queryKey: ["window", qor1], enabled: !!qor1, ...live, queryFn: () => readWindow(qor1!) });
}

export function useBalance(account: Address | undefined) {
  return useQuery({ queryKey: ["balance", account], enabled: !!account, ...live, queryFn: () => publicClient.getBalance({ address: account! }) });
}
