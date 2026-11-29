import { useQuery } from "@tanstack/react-query";
import type { Abi, Address } from "viem";
import { config, pools } from "../config";
import { canaryRegistryAbi, coverPoolAbi } from "../generated/abis";
import { byNewest, describe, pageRanges, type FeedItem } from "../lib/activity";
import { publicClient } from "../lib/chain";

interface Source {
  label: string;
  address: Address;
  abi: Abi;
  from: bigint;
}

function sources(): Source[] {
  const d = config.deployment;
  if (!d) return [];
  const out: Source[] = pools.map((p) => ({
    label: p.label,
    address: p.address,
    abi: coverPoolAbi as Abi,
    from: BigInt(d.poolInfo[String(p.id)]!.block),
  }));
  // The current registry was deployed just before the current test pool (deploy-test.ts), or with everything.
  const testBlock = BigInt(d.poolInfo["1"]?.block ?? d.deployBlock);
  out.push({ label: "Canary registry", address: d.registry, abi: canaryRegistryAbi as Abi, from: d.previous?.length ? testBlock - 20n : BigInt(d.deployBlock) });
  // Retired test registries + pools (each test canary dies in a demo run): their signed claims and deaths are history worth showing.
  d.previous?.forEach((p, i) => {
    const n = i + 1;
    out.push({ label: `Test canary pool (retired #${n})`, address: p.testPool, abi: coverPoolAbi as Abi, from: BigInt(d.deployBlock) });
    out.push({ label: `Canary registry (retired #${n})`, address: p.registry, abi: canaryRegistryAbi as Abi, from: BigInt(d.deployBlock) });
  });
  return out;
}

const timestamps = new Map<bigint, bigint>();

export interface Feed {
  items: (FeedItem & { time?: bigint })[];
  head: bigint;
}

/** Every Canary event since deployment, newest first; refreshed every 30 s. */
export function useActivity(limit = 60) {
  return useQuery({
    queryKey: ["activity", config.deployment?.registry, limit],
    enabled: !!config.deployment,
    refetchInterval: 30_000,
    retry: 3,
    queryFn: async (): Promise<Feed> => {
      const head = await publicClient.getBlockNumber();
      const items: FeedItem[] = [];
      // One request per (contract, ≤10k-block range), all in parallel.
      const jobs = sources().flatMap((s) => pageRanges(s.from, head).map(([fromBlock, toBlock]) => ({ s, fromBlock, toBlock })));
      const results = await Promise.all(
        jobs.map(({ s, fromBlock, toBlock }) =>
          publicClient.getContractEvents({ address: s.address, abi: s.abi, fromBlock, toBlock }).then((logs) => ({ s, logs })),
        ),
      );
      for (const { s, logs } of results) {
        for (const l of logs) {
          const d = describe(l.eventName as string, (l.args ?? {}) as Record<string, unknown>);
          if (!d || l.blockNumber === null || l.transactionHash === null || l.logIndex === null) continue;
          items.push({ key: `${l.transactionHash}-${l.logIndex}`, block: l.blockNumber, logIndex: l.logIndex, tx: l.transactionHash, source: s.label, ...d });
        }
      }
      const top = items.sort(byNewest).slice(0, limit);
      const missing = [...new Set(top.map((i) => i.block))].filter((b) => !timestamps.has(b));
      await Promise.all(missing.map(async (b) => timestamps.set(b, (await publicClient.getBlock({ blockNumber: b })).timestamp)));
      return { head, items: top.map((i) => ({ ...i, time: timestamps.get(i.block) })) };
    },
  });
}
