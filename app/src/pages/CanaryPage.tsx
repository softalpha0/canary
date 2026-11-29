import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CanaryArt } from "../components/CanaryArt";
import { Addr, Badge, Button, Card, Code, Notice, Stat } from "../components/ui";
import { pools } from "../config";
import { useCanaries, usePoolConfig, usePoolState } from "../hooks/useChain";
import { deriveCanary, type DerivedCanary } from "../lib/canary";
import { fmtBps, fmtDateTime, fmtQor } from "../lib/format";
import { StatusPulse } from "./Home";

export function CanaryPage() {
  const id = Number(useParams().id);
  const { data: canaries, isLoading } = useCanaries();
  const c = canaries?.find((x) => x.id === id);
  const pool = pools.find((p) => p.canaryId === id);
  const { data: cfg } = usePoolConfig(pool);
  const { data: st } = usePoolState(pool);
  const [derived, setDerived] = useState<DerivedCanary | null>(null);
  const [ms, setMs] = useState<number>();

  if (isLoading) return <p className="text-muted">Loading…</p>;
  if (!c) return <Notice tone="warn">No canary #{id}. Canary 0 is the real one, canary 1 the test one.</Notice>;

  const match = derived && derived.address.toLowerCase() === c.addr.toLowerCase();
  const bounty = st && cfg ? minBig(minBig((st.totalAssets * cfg.bountyBps) / 10_000n, cfg.bountyCap), st.freeAssets) : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-6">
        <CanaryArt dead={c.dead} className="h-28 w-auto" />
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-canary">{c.isTest ? "Test canary · demo key" : "Real canary · nobody's key"}</div>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-4xl font-extrabold tracking-tight">{c.label}</h1>
            <StatusPulse dead={c.dead} />
            {c.isTest && <Badge tone="canary">TEST</Badge>}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Status" value={c.dead ? "Dead" : "Alive"} />
        <Stat label="Died" value={c.dead ? fmtDateTime(c.deadAt) : "Not yet"} />
        <Stat label="Reporter" value={c.dead ? <Addr address={c.reporter} /> : "None"} />
        <Stat
          label="Bounty"
          value={st?.bountyPaid ? "Paid" : fmtQor(bounty)}
          hint={cfg ? `${fmtBps(cfg.bountyBps)} of assets, capped at ${fmtQor(cfg.bountyCap)}` : undefined}
        />
      </div>

      <Card title="Canary address">
        <Addr address={c.addr} full />
      </Card>

      {c.isTest ? (
        <Card title="Why this one can die">
          <p className="text-sm text-muted">
            The team holds this canary's private key (generated with <span className="font-mono">pnpm canary:gen-test</span>, kept in{" "}
            <span className="font-mono">.env</span>). The demo kills it by signing the registry's break digest and submitting it from the reporter account:
          </p>
          <div className="mt-3">
            <Code>pnpm demo:kill</Code>
          </div>
          <p className="mt-3 text-sm text-muted">The page turns red within 5 seconds, without a reload. Then policy holders claim with an ML-DSA-87 signature.</p>
        </Card>
      ) : (
        <Card title="Verify this canary yourself">
          <p className="text-sm text-muted">
            The public key is <span className="font-mono">hash_to_curve(phrase)</span> on secp256k1 (RFC 9380, suite{" "}
            <span className="font-mono">secp256k1_XMD:SHA-256_SSWU_RO_</span>) with Canary's own domain tag. The point comes straight out of a hash, so
            nobody ever picked its private key. Only an ECDSA break could sign for it.
          </p>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-muted">Phrase (stored on-chain)</dt>
              <dd>
                <Code>{c.phrase}</Code>
              </dd>
            </div>
            <div>
              <dt className="text-muted">Domain separation tag (DST)</dt>
              <dd>
                <Code>{c.dst}</Code>
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              onClick={() => {
                const t = performance.now();
                setDerived(deriveCanary(c.phrase, c.dst));
                setMs(Math.round(performance.now() - t));
              }}
            >
              Re-derive in my browser
            </Button>
            {derived && (match ? <Badge tone="ok">✓ MATCH: computed address equals the on-chain canary</Badge> : <Badge tone="bad">✗ MISMATCH</Badge>)}
          </div>
          {derived && (
            <dl className="mt-4 grid gap-3 text-sm">
              <div>
                <dt className="text-muted">Computed in your browser ({ms} ms)</dt>
                <dd className="font-mono break-all">{derived.address}</dd>
              </div>
              <div>
                <dt className="text-muted">On-chain (CanaryRegistry.getCanary({c.id}))</dt>
                <dd className="font-mono break-all">{c.addr}</dd>
              </div>
              <div>
                <dt className="text-muted">Public key (04 ‖ X ‖ Y)</dt>
                <dd className="font-mono text-xs break-all">{derived.pubkey}</dd>
              </div>
            </dl>
          )}
          <p className="mt-4 text-sm text-muted">Prefer a terminal? From the repo:</p>
          <Code>pnpm canary:verify</Code>
        </Card>
      )}

      {pool && (
        <Link to={`/pool/${pool.id}`} className="inline-block rounded-lg bg-canary px-4 py-2 font-semibold text-ink">
          Open this canary's pool
        </Link>
      )}
    </div>
  );
}

const minBig = (a: bigint, b: bigint) => (a < b ? a : b);
