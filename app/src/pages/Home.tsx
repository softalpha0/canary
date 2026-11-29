import { Link } from "react-router-dom";
import { CanaryArt } from "../components/CanaryArt";
import { Addr, Badge, Notice } from "../components/ui";
import { config, isDeployed, pools } from "../config";
import { realCanary } from "../generated/canary";
import { useActivity } from "../hooks/useActivity";
import { useCanaries, usePoolState, type CanaryState } from "../hooks/useChain";
import { fmtBps, fmtDateTime, fmtQor } from "../lib/format";

export function Home() {
  const { data: canaries, isLoading, error } = useCanaries();
  const real = canaries?.find((c) => !c.isTest);
  const realDead = real?.dead ?? false;
  return (
    <div className="space-y-20">
      {/* Hero */}
      <section className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.03] px-3 py-1 text-xs font-medium text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-canary" aria-hidden /> QoreChain testnet · Post-Quantum dApp
          </div>
          <h1 className="mt-5 text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
            Is ECDSA still <span className={realDead ? "text-bad" : "bg-gradient-to-r from-canary to-[#ffe27a] bg-clip-text text-transparent"}>{realDead ? "dead" : "alive"}</span>?
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            Canary watches a secp256k1 key that <span className="text-fg">nobody knows the private key for</span>. A valid signature from it is public proof that the crypto
            behind Bitcoin and Ethereum keys is broken. Cover pays out the moment that happens, and only{" "}
            <span className="text-fg">post-quantum ML-DSA-87 signatures</span> can move the money.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/setup" className="rounded-xl bg-canary px-5 py-3 font-semibold text-ink shadow-[0_10px_30px_-10px_rgba(245,197,24,0.7)] transition hover:bg-[#ffd43a]">
              Get set up
            </Link>
            <Link to="/pool/1" className="rounded-xl border border-line bg-white/[0.03] px-5 py-3 font-semibold transition hover:border-white/25 hover:bg-white/[0.06]">
              Try the test pool
            </Link>
            {config.videoUrl && (
              <a
                href={config.videoUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-line bg-white/[0.03] px-5 py-3 font-semibold transition hover:border-white/25 hover:bg-white/[0.06]"
              >
                ▶ Watch the demo
              </a>
            )}
          </div>
          {real && (
            <p className={`mt-6 flex items-center gap-2 text-sm ${realDead ? "text-bad" : "text-ok"}`}>
              <span className={`h-2 w-2 rounded-full ${realDead ? "bg-bad" : "bg-ok"}`} aria-hidden />
              {realDead ? `The real canary died at ${fmtDateTime(real.deadAt)}.` : "The real canary is alive: no ECDSA break has been proven."}
            </p>
          )}
        </div>
        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div
            className={`absolute inset-6 rounded-full blur-3xl ${realDead ? "bg-bad/20" : "bg-canary/15"}`}
            aria-hidden
          />
          <CanaryArt dead={realDead} className="relative w-full drop-shadow-[0_30px_40px_rgba(0,0,0,0.5)]" />
        </div>
      </section>

      {!isDeployed && (
        <Notice tone="warn">
          Canary's contracts aren't deployed yet. The real canary is already derived (<span className="font-mono">{realCanary.address}</span>).
        </Notice>
      )}
      {error && <Notice tone="bad">The testnet RPC didn't answer. Retrying every few seconds…</Notice>}

      {isDeployed && <LiveStats />}

      {/* Canaries */}
      <section>
        <SectionTitle eyebrow="The tripwires" title="Two canaries, one question" />
        <div className="grid gap-6 md:grid-cols-2">
          {isLoading && <p className="text-muted">Loading canaries…</p>}
          {canaries?.map((c) => <CanaryCard key={c.id} c={c} />)}
        </div>
      </section>

      {/* How it works */}
      <section>
        <SectionTitle eyebrow="How it works" title="A key nobody owns, cover that only post-quantum signatures can claim" />
        <ol className="grid gap-5 md:grid-cols-3">
          {[
            ["A key nobody owns", "The canary's public key is hashed onto the curve from a public phrase (RFC 9380). No one ever had its private key, and you can re-derive it in your browser.", "#"],
            ["Cover against Q-Day", "LPs deposit QOR and earn premiums; buyers pay a premium for cover. Every account holds an ML-DSA-87 key registered with proof of possession.", "◆"],
            ["Pay out in post-quantum", "If anyone signs with the canary key, ECDSA is broken. From then on claims and withdrawals need the owner's ML-DSA-87 signature, checked on-chain by pqcVerify.", "✓"],
          ].map(([t, d], i) => (
            <li key={t} className="relative rounded-2xl border border-line bg-gradient-to-b from-white/[0.035] to-transparent p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-canary/15 font-mono text-lg font-bold text-canary">{i + 1}</div>
              <h3 className="mt-4 text-lg font-semibold">{t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Proof band */}
      <section className="glow-ring rounded-3xl border border-canary/20 bg-gradient-to-br from-canary/[0.08] via-transparent to-ok/[0.05] p-8 md:p-10">
        <div className="grid items-center gap-8 md:grid-cols-[1.3fr_1fr]">
          <div>
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Don't trust it. Check it.</h2>
            <p className="mt-3 text-muted">
              Every claim in this demo is on-chain or in the repo: scoped EVM windows, ML-DSA-87 authorisation via pqcVerify, a two-stage QCAI audit (72 → 85/100) and 107
              Foundry tests.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end">
            <Link to="/canary/0" className="rounded-xl bg-canary px-4 py-2.5 font-semibold text-ink transition hover:bg-[#ffd43a]">
              Verify the canary
            </Link>
            <Link to="/activity" className="rounded-xl border border-line bg-white/[0.03] px-4 py-2.5 font-semibold transition hover:bg-white/[0.06]">
              Live activity
            </Link>
            <a href={config.repoUrl} target="_blank" rel="noreferrer" className="rounded-xl border border-line bg-white/[0.03] px-4 py-2.5 font-semibold transition hover:bg-white/[0.06]">
              Source ↗
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="mb-6">
      <div className="text-xs font-semibold uppercase tracking-[0.16em] text-canary">{eyebrow}</div>
      <h2 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">{title}</h2>
    </div>
  );
}

function LiveStats() {
  const a = usePoolState(pools[0]);
  const b = usePoolState(pools[1]);
  const { data: feed } = useActivity();
  const sum = (k: "totalAssets" | "activeCover") => (a.data && b.data ? a.data[k] + b.data[k] : undefined);
  const pq = feed?.items.filter((i) => i.pq).length;
  const tiles: [string, string, string][] = [
    ["Value in pools", fmtQor(sum("totalAssets"), 2), "QOR backing cover"],
    ["Active cover", fmtQor(sum("activeCover"), 2), "paid out if a canary dies"],
    ["PQ-signed actions", pq === undefined ? "…" : String(pq), "claims & withdrawals via pqcVerify"],
    ["Contracts", "3", "scoped windows only"],
  ];
  return (
    <section aria-label="Live on testnet" className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4">
      {tiles.map(([label, value, hint]) => (
        <div key={label} className="bg-panel/95 p-5">
          <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">{label}</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-fg">{value}</div>
          <div className="mt-1 text-xs text-muted">{hint}</div>
        </div>
      ))}
    </section>
  );
}

function CanaryCard({ c }: { c: CanaryState }) {
  const pool = pools.find((p) => p.canaryId === c.id);
  const { data: st } = usePoolState(pool);
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-gradient-to-b from-white/[0.04] to-transparent p-6 transition hover:-translate-y-0.5 ${
        c.dead ? "border-bad/40" : "border-line hover:border-white/20"
      }`}
    >
      <div className={`absolute inset-x-0 top-0 h-1 ${c.dead ? "bg-bad" : c.isTest ? "bg-canary" : "bg-ok"}`} aria-hidden />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">{c.isTest ? "Test canary" : "Real canary"}</h3>
          <p className="mt-0.5 text-sm text-muted">{c.label}</p>
          {c.isTest && (
            <div className="mt-2">
              <Badge tone="canary">TEST: key held by the team, killed on camera</Badge>
            </div>
          )}
        </div>
        <StatusPulse dead={c.dead} />
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
        <div className="col-span-2">
          <dt className="text-muted">Canary address</dt>
          <dd className="mt-0.5">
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
          <dd className="font-mono text-base">{fmtQor(st?.totalAssets)}</dd>
        </div>
        <div>
          <dt className="text-muted">Active cover</dt>
          <dd className="font-mono text-base">{fmtQor(st?.activeCover)}</dd>
        </div>
        <div>
          <dt className="text-muted">Premium rate</dt>
          <dd className="font-mono text-base">{st ? `${fmtBps(st.premiumRateBps)} / year` : "…"}</dd>
        </div>
        <div>
          <dt className="text-muted">New cover</dt>
          <dd>{st ? (c.dead ? "Closed" : st.paused ? "Paused" : "Open") : "…"}</dd>
        </div>
      </dl>
      <div className="mt-6 flex flex-wrap gap-3 text-sm">
        <Link className="rounded-xl border border-line px-3.5 py-2 transition hover:border-white/25 hover:bg-white/5" to={`/canary/${c.id}`}>
          Verify this canary
        </Link>
        {pool && (
          <Link className="rounded-xl bg-canary px-3.5 py-2 font-semibold text-ink transition hover:bg-[#ffd43a]" to={`/pool/${pool.id}`}>
            Open pool →
          </Link>
        )}
      </div>
    </div>
  );
}

export function StatusPulse({ dead }: { dead: boolean }) {
  return dead ? (
    <span className="inline-flex items-center gap-2 rounded-full border border-bad/40 bg-bad/15 px-3 py-1 text-sm font-bold text-bad">
      <span className="h-2.5 w-2.5 rounded-full bg-bad" aria-hidden /> DEAD
    </span>
  ) : (
    <span className="inline-flex items-center gap-2 rounded-full border border-ok/40 bg-ok/10 px-3 py-1 text-sm font-bold text-ok">
      <span className="relative flex h-2.5 w-2.5" aria-hidden>
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-60" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-ok" />
      </span>
      ALIVE
    </span>
  );
}
