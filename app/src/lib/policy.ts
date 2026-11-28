/** Policy and withdrawal-request status, mirroring CoverPool's eligibility rules (claimPayout / expire). */

export interface PolicyData {
  owner: `0x${string}`;
  coverAmount: bigint;
  start: bigint;
  expiry: bigint;
  released: boolean;
  paid: boolean;
}

export interface PoolDeath {
  dead: boolean;
  deadAt: bigint;
  claimWindow: bigint;
  settled: boolean;
}

export type PolicyStatus = "active" | "expirable" | "expired" | "claimable" | "paid" | "lapsed";

export const POLICY_LABEL: Record<PolicyStatus, string> = {
  active: "Active",
  expirable: "Expired (release cover)",
  expired: "Expired",
  claimable: "Claimable",
  paid: "Paid",
  lapsed: "Lapsed (claim window closed)",
};

export function policyStatus(p: PolicyData, pool: PoolDeath, now: bigint): PolicyStatus {
  if (p.paid) return "paid";
  if (p.released) return "expired";
  if (pool.dead) {
    const eligible = p.start <= pool.deadAt && pool.deadAt < p.expiry;
    if (eligible) return !pool.settled && now <= pool.deadAt + pool.claimWindow ? "claimable" : "lapsed";
    // Not active at death: it expired at or before death. Expirable unless the pool settled.
    if (pool.settled) return "expired";
    return now >= p.expiry ? "expirable" : "active";
  }
  return now >= p.expiry ? "expirable" : "active";
}

export interface RequestData {
  owner: `0x${string}`;
  shares: bigint;
  unlockAt: bigint;
  closed: boolean;
}

export type RequestStatus = "cooling" | "ready" | "closed";

export function requestStatus(r: RequestData, now: bigint): RequestStatus {
  if (r.closed) return "closed";
  return now < r.unlockAt ? "cooling" : "ready";
}
