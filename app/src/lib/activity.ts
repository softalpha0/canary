/**
 * Activity feed (plan 06, P1 /activity): every Canary event from the chain, newest first.
 * eth_getLogs on the public RPC is capped at 10,000 blocks per call (SPIKES S5), so reads are paged.
 */
import type { Address, Hex } from "viem";

export const MAX_LOG_RANGE = 10_000n;

/** Split [from, to] into inclusive ranges of at most `step` blocks (to - from + 1 ≤ step). */
export function pageRanges(from: bigint, to: bigint, step = MAX_LOG_RANGE): [bigint, bigint][] {
  const out: [bigint, bigint][] = [];
  for (let a = from; a <= to; a += step) out.push([a, a + step - 1n < to ? a + step - 1n : to]);
  return out;
}

export interface FeedItem {
  key: string;
  block: bigint;
  logIndex: number;
  tx: Hex;
  source: string;
  /** Plain-English description. */
  text: string;
  /** Authorised by an ML-DSA-87 signature checked with pqcVerify. */
  pq: boolean;
  tone: "ok" | "bad" | "warn" | "muted" | "canary";
  actor?: Address;
}

type Args = Record<string, unknown>;
const qor = (wei: unknown) =>
  typeof wei === "bigint" ? `${(Number(wei) / 1e18).toLocaleString("en-US", { maximumFractionDigits: 4 })} QOR` : "?";

/** Describe one decoded event, or null for events the feed doesn't show (e.g. NonceUsed). */
export function describe(eventName: string, a: Args): Pick<FeedItem, "text" | "pq" | "tone" | "actor"> | null {
  switch (eventName) {
    case "Deposited":
      return { text: `deposited ${qor(a.assets)}`, pq: false, tone: "muted", actor: a.receiver as Address };
    case "CoverBought":
      return { text: `bought ${qor(a.coverAmount)} of cover (policy #${a.policyId})`, pq: false, tone: "muted", actor: a.owner as Address };
    case "WithdrawRequested":
      return { text: `requested a withdrawal (request #${a.requestId})`, pq: true, tone: "canary", actor: a.owner as Address };
    case "WithdrawCancelled":
      return { text: `cancelled withdrawal request #${a.requestId}`, pq: true, tone: "canary", actor: a.owner as Address };
    case "Withdrawn":
      return { text: `withdrew ${qor(a.assets)} (request #${a.requestId})`, pq: true, tone: "canary", actor: a.owner as Address };
    case "PayoutClaimed":
      return { text: `claimed a ${qor(a.amount)} payout (policy #${a.policyId})`, pq: true, tone: "ok", actor: a.owner as Address };
    case "PolicyExpired":
      return { text: `policy #${a.policyId} expired and released its cover`, pq: false, tone: "muted" };
    case "BountyPaid":
      return { text: `reporter bounty paid: ${qor(a.amount)}`, pq: false, tone: "warn", actor: a.reporter as Address };
    case "Settled":
      return { text: `pool settled after the claim window (${qor(a.releasedCover)} released to LPs)`, pq: false, tone: "muted" };
    case "PremiumRateSet":
      return { text: `admin set the premium rate to ${a.bps} bps`, pq: true, tone: "canary" };
    case "PausedSet":
      return { text: `admin ${a.paused ? "paused" : "unpaused"} new cover`, pq: true, tone: "canary" };
    case "CanaryDied":
      return { text: `${a.isTest ? "TEST canary" : "REAL canary"} #${a.id} died: ECDSA break proven on-chain`, pq: false, tone: "bad", actor: a.reporter as Address };
    default:
      return null;
  }
}

/** Newest first: higher block first, then higher log index. */
export const byNewest = (x: FeedItem, y: FeedItem) => (x.block === y.block ? y.logIndex - x.logIndex : x.block > y.block ? -1 : 1);
