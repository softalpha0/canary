import { Addr, Badge, Notice, TxLink } from "../components/ui";
import { isDeployed } from "../config";
import { useActivity } from "../hooks/useActivity";
import { fmtDateTime } from "../lib/format";

export function Activity() {
  const { data, isLoading, error } = useActivity();
  if (!isDeployed) {
    return (
      <div className="space-y-6">
        <h1 className="text-4xl font-extrabold tracking-tight">Activity</h1>
        <Notice tone="warn">Canary's contracts aren't deployed yet.</Notice>
      </div>
    );
  }
  const pqCount = data?.items.filter((i) => i.pq).length ?? 0;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight">Activity</h1>
        <p className="mt-2 max-w-3xl text-muted">
          Everything that happened in Canary's pools and registry on QoreChain testnet, read straight from the chain, newest first. Actions marked{" "}
          <Badge tone="canary">ML-DSA-87</Badge> were authorised by a post-quantum signature checked on-chain with <span className="font-mono">pqcVerify</span>.
        </p>
      </div>
      {error && <Notice tone="bad">The testnet RPC didn't answer. Retrying…</Notice>}
      {isLoading && <p className="text-muted">Reading events from the chain…</p>}
      {data && (
        <p className="text-sm text-muted">
          {data.items.length} recent events · {pqCount} post-quantum authorised · up to block {data.head.toString()}
        </p>
      )}
      {data?.items.length === 0 && <Notice>No activity yet.</Notice>}
      <ol className="space-y-3">
        {data?.items.map((i) => (
          <li key={i.key} className={`rounded-2xl border bg-gradient-to-b from-white/[0.035] to-transparent p-4 ${i.pq ? "border-canary/25" : i.tone === "bad" ? "border-bad/30" : "border-line"}`}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {i.pq && <Badge tone="canary">ML-DSA-87</Badge>}
              {i.tone === "bad" && <Badge tone="bad">DEAD</Badge>}
              <span className="text-fg">
                {i.actor && (
                  <>
                    <Addr address={i.actor} />{" "}
                  </>
                )}
                {i.text}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              <span>{i.source}</span>
              <span>{i.time ? fmtDateTime(i.time) : `block ${i.block}`}</span>
              <TxLink hash={i.tx} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
