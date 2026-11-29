import { useState } from "react";
import { useAccount } from "wagmi";
import { PQAuthorizeButton } from "../components/PQAuthorizeButton";
import { Card, Field, Notice, inputCls } from "../components/ui";
import { pools, type PoolRef } from "../config";
import { coverPoolAbi } from "../generated/abis";
import { usePoolConfig, usePoolState } from "../hooks/useChain";
import { fmtBps } from "../lib/format";

/** Admin can pause new cover and set the premium rate, nothing else; both ML-DSA signed (plan 06 /admin). */
export function Admin() {
  const { address } = useAccount();
  if (pools.length === 0 || !address) {
    return (
      <div className="space-y-6">
        <h1 className="text-4xl font-extrabold tracking-tight">Admin</h1>
        <Notice tone={pools.length === 0 ? "warn" : "muted"}>
          {pools.length === 0 ? "Canary's contracts aren't deployed yet." : "Connect the admin's EVM wallet."}
        </Notice>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-extrabold tracking-tight">Admin</h1>
      <p className="text-muted">The admin can pause new cover and change the premium rate, nothing else. It can't touch LP funds or policies.</p>
      <div className="grid gap-6 lg:grid-cols-2">
        {pools.map((p) => (
          <AdminPanel key={p.id} pool={p} me={address} />
        ))}
      </div>
    </div>
  );
}

function AdminPanel({ pool, me }: { pool: PoolRef; me: `0x${string}` }) {
  const { data: cfg } = usePoolConfig(pool);
  const { data: st } = usePoolState(pool);
  const [rate, setRate] = useState("");
  if (!cfg || !st) return <Card title={pool.label}>Loading…</Card>;
  if (cfg.admin.toLowerCase() !== me.toLowerCase()) {
    return (
      <Card title={pool.label}>
        <Notice>
          Only the pool admin (<span className="font-mono break-all">{cfg.admin}</span>) can use this panel.
        </Notice>
      </Card>
    );
  }
  const bps = /^\d+$/.test(rate) ? BigInt(rate) : undefined;
  return (
    <Card title={pool.label}>
      <div className="space-y-6">
        <div>
          <p className="mb-3 text-sm">
            New cover is <b>{st.paused ? "paused" : "open"}</b>.
          </p>
          <PQAuthorizeButton
            pool={pool.address}
            action="SET_PAUSED"
            owner={cfg.admin}
            variant={st.paused ? "primary" : "danger"}
            params={{ types: [{ type: "bool" }], values: [!st.paused] }}
            label={st.paused ? "Unpause new cover" : "Pause new cover"}
            build={(deadline, sig) => ({ address: pool.address, abi: coverPoolAbi, functionName: "setPaused", args: [!st.paused, deadline, sig] })}
          />
        </div>
        <div className="space-y-3">
          <Field label="Premium rate (basis points a year)" hint={`Now ${st.premiumRateBps} bps (${fmtBps(st.premiumRateBps)}). Maximum ${cfg.maxRateBps} bps.`}>
            <input className={inputCls} inputMode="numeric" value={rate} placeholder={st.premiumRateBps.toString()} onChange={(e) => setRate(e.target.value)} />
          </Field>
          <PQAuthorizeButton
            pool={pool.address}
            action="SET_RATE"
            owner={cfg.admin}
            params={{ types: [{ type: "uint256" }], values: [bps ?? 0n] }}
            label="Set premium rate"
            disabled={bps === undefined || bps > cfg.maxRateBps}
            build={(deadline, sig) => ({ address: pool.address, abi: coverPoolAbi, functionName: "setPremiumRate", args: [bps!, deadline, sig] })}
          />
        </div>
      </div>
    </Card>
  );
}
