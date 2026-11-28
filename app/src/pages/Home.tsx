import { Link } from "react-router-dom";
import { Addr, Badge, Card, Notice } from "../components/ui";
import { config, isDeployed, pools } from "../config";
import { realCanary } from "../generated/canary";
import { useCanaries, usePoolState, type CanaryState } from "../hooks/useChain";
import { fmtBps, fmtDateTime, fmtQor } from "../lib/format";

export function Home() {
  const { data: canaries, isLoading, error } = useCanaries();
  const anyDead = canaries?.some((c) => c.dead && !c.isTest);
  return (
    <div className="space-y-10">
      <section className="text-center">
        <h1 className="text-4xl font-bold sm:text-5xl">
          Is ECDSA still <span className="text-canary">alive</span>?
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-muted">
          Canary watches a secp256k1 key that nobody knows the private key for. A valid signature from it is public proof that the crypto behind Bitcoin
          and Ethereum keys is broken. Cover pays out the moment that happens, and only post-quantum signatures can move the money.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/setup" className="rounded-lg bg-canary px-5 py-2.5 font-semibold text-ink hover:bg-canary/90">
            Get set up
          </Link>
          <Link to="/pool/1" className="rounded-lg border border-line px-5 py-2.5 font-semibold hover:bg-white/5">
            Try the test pool
          </Link>
          {config.videoUrl && (
            <a href={config.videoUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-line px-5 py-2.5 font-semibold hover:bg-white/5">
              ▶ Watch the 3-minute demo
            </a>
          )}
          <a href={config.repoUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-line px-5 py-2.5 font-semibold hover:bg-white/5">
            Source on GitHub
          </a>
        </div>
        {anyDead === false && <p className="mt-4 text-sm text-ok">✓ The real canary is alive: no ECDSA break has been proven.</p>}
      </section>

      {!isDeployed && (
        <Notice tone="warn">
          Canary's contracts aren't deployed yet. The real canary is already derived (<span className="font-mono">{realCanary.address}</span>); pool
          figures appear after <span className="font-mono">pnpm deploy:testnet</span>.
        </Notice>
      )}
      {error && <Notice tone="bad">The testnet RPC didn't answer. Retrying every few seconds…</Notice>}

      <div className="grid gap-6 md:grid-cols-2">
        {isLoading && <p className="text-muted">Loading canaries…</p>}
        {canaries?.map((c) => <CanaryCard key={c.id} c={c} />)}
      </div>

      <section>
        <h2 className="mb-4 text-2xl font-semibold">How it works</h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {[
            ["1. A key nobody owns", "The canary's public key is hashed onto the curve from a public phrase (RFC 9380). No one ever had its private key. Re-derive it in your browser."],
            ["2. Cover against Q-Day", "LPs deposit QOR and earn premiums. Buyers pay a premium for cover. Every account has a registered ML-DSA-87 key."],
            ["3. Pay out in post-quantum", "If anyone signs with the canary key, ECDSA is broken. Claims and withdrawals then need the owner's ML-DSA-87 signature, checked on-chain by pqcVerify."],
          ].map(([t, d]) => (
            <li key={t} className="rounded-xl border border-line bg-panel p-5">
              <h3 className="font-semibold text-canary">{t}</h3>
              <p className="mt-2 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function CanaryCard({ c }: { c: CanaryState }) {
  const pool = pools.find((p) => p.canaryId === c.id);
  const { data: st } = usePoolState(pool);
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{c.label}</h2>
          {c.isTest && <Badge tone="canary">TEST: key held by the team, killed on camera</Badge>}
        </div>
        <StatusPulse dead={c.dead} />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="col-span-2">
          <dt className="text-muted">Canary address</dt>
          <dd>
            <Addr address={c.addr} />
          </dd>
        </div>
        {c.dead && (
          <div className="col-span-2">
            <dt className="text-muted">Died</dt>
            <dd className="font-mono">{fmtDateTime(c.deadAt)}</dd>
          </div>
        )}
        <div>
          <dt className="text-muted">Pool size</dt>
          <dd className="font-mono">{fmtQor(st?.totalAssets)}</dd>
        </div>
        <div>
          <dt className="text-muted">Active cover</dt>
          <dd className="font-mono">{fmtQor(st?.activeCover)}</dd>
        </div>
        <div>
          <dt className="text-muted">Premium rate</dt>
          <dd className="font-mono">{st ? `${fmtBps(st.premiumRateBps)} / year` : "…"}</dd>
        </div>
        <div>
          <dt className="text-muted">New cover</dt>
          <dd>{st ? (c.dead ? "Closed" : st.paused ? "Paused" : "Open") : "…"}</dd>
        </div>
      </dl>
      <div className="mt-5 flex flex-wrap gap-3 text-sm">
        <Link className="rounded-lg border border-line px-3 py-1.5 hover:bg-white/5" to={`/canary/${c.id}`}>
          Verify this canary
        </Link>
        {pool && (
          <Link className="rounded-lg bg-canary px-3 py-1.5 font-semibold text-ink hover:bg-canary/90" to={`/pool/${pool.id}`}>
            Open pool
          </Link>
        )}
      </div>
    </Card>
  );
}

export function StatusPulse({ dead }: { dead: boolean }) {
  return dead ? (
    <span className="inline-flex items-center gap-2 rounded-full bg-bad/20 px-3 py-1 font-bold text-bad">
      <span className="h-2.5 w-2.5 rounded-full bg-bad" aria-hidden /> DEAD
    </span>
  ) : (
    <span className="inline-flex items-center gap-2 rounded-full bg-ok/15 px-3 py-1 font-bold text-ok">
      <span className="relative flex h-2.5 w-2.5" aria-hidden>
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-60" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-ok" />
      </span>
      ALIVE
    </span>
  );
}
