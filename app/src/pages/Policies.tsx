import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { zeroHash } from "viem";
import { useAccount } from "wagmi";
import { Code } from "../components/ui";
import { demoAccounts } from "../generated/accounts";
import { loadNote, noteHashOf, shortEnvelope } from "../lib/seal";
import { useQorex } from "../hooks/useQorex";
import { PQAuthorizeButton } from "../components/PQAuthorizeButton";
import { Badge, Button, Card, Notice, TxStatus } from "../components/ui";
import { isDeployed } from "../config";
import { coverPoolAbi } from "../generated/abis";
import { useMyPolicies, useNow, usePoolConfig, usePoolState, type MyPolicy } from "../hooks/useChain";
import { useSendTx } from "../hooks/useSendTx";
import { fmtCountdown, fmtDateTime, fmtQor, shortAddr, toEvm } from "../lib/format";
import { POLICY_LABEL, policyStatus, type PolicyStatus } from "../lib/policy";

const tone: Record<PolicyStatus, "ok" | "bad" | "warn" | "muted" | "canary"> = {
  active: "ok",
  expirable: "muted",
  expired: "muted",
  claimable: "canary",
  paid: "ok",
  lapsed: "bad",
};

export function Policies() {
  const { address } = useAccount();
  // Policies owned by the EVM wallet, plus those owned by the connected QoreX account (QoreX-mode pools, D-015).
  const q = useQorex();
  const qorexAddr = q.qor1 ? (toEvm(q.qor1) as `0x${string}`) : undefined;
  const mine = useMyPolicies(address);
  const viaQorex = useMyPolicies(qorexAddr && qorexAddr.toLowerCase() !== address?.toLowerCase() ? qorexAddr : undefined);
  const data = mine.data || viaQorex.data ? [...(mine.data ?? []), ...(viaQorex.data ?? [])] : undefined;
  const isLoading = mine.isLoading;
  const error = mine.error ?? viaQorex.error;

  if (!isDeployed || !address) {
    return (
      <div className="space-y-6">
        <h1 className="text-4xl font-extrabold tracking-tight">My cover</h1>
        <Notice tone={isDeployed ? "muted" : "warn"}>
          {isDeployed ? "Connect your EVM wallet to see your cover." : "Canary's contracts aren't deployed yet."}
        </Notice>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-extrabold tracking-tight">My cover</h1>
      {error && <Notice tone="bad">The testnet RPC didn't answer. Retrying every few seconds…</Notice>}
      {isLoading && <p className="text-muted">Loading policies…</p>}
      {data?.length === 0 && (
        <Card>
          <p className="text-muted">
            You have no policies yet. <Link to="/pool/1" className="underline">Buy cover on the test pool</Link>.
          </p>
        </Card>
      )}
      <ul className="space-y-4">
        {data
          ?.slice()
          .sort((a, b) => Number(b.start - a.start))
          .map((p) => (
            <PolicyRow key={`${p.pool.address}-${p.id}`} p={p} />
          ))}
      </ul>
    </div>
  );
}

function PolicyRow({ p }: { p: MyPolicy }) {
  const { data: cfg } = usePoolConfig(p.pool);
  const { data: st } = usePoolState(p.pool);
  const now = useNow();
  const exp = useSendTx();
  const status = cfg && st ? policyStatus(p, { dead: st.dead, deadAt: st.deadAt, claimWindow: cfg.claimWindow, settled: st.settled }, now) : undefined;

  return (
    <li className="rounded-2xl border border-line bg-gradient-to-b from-white/[0.035] to-transparent p-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-mono text-lg">{fmtQor(p.coverAmount)}</span>
        {status && <Badge tone={tone[status]}>{POLICY_LABEL[status]}</Badge>}
        <span className="text-sm text-muted">
          {p.pool.label} · policy #{p.id.toString()} · owner <span className="font-mono">{shortAddr(p.owner)}</span>
        </span>
      </div>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-muted">Start</dt>
          <dd className="font-mono">{fmtDateTime(p.start)}</dd>
        </div>
        <div>
          <dt className="text-muted">Expiry</dt>
          <dd className="font-mono">{fmtDateTime(p.expiry)}</dd>
        </div>
        <div>
          <dt className="text-muted">{status === "claimable" ? "Claim closes in" : status === "active" ? "Time left" : ""}</dt>
          <dd className="font-mono">
            {status === "claimable" && cfg && st ? fmtCountdown(st.deadAt + cfg.claimWindow - now) : status === "active" ? fmtCountdown(p.expiry - now) : ""}
          </dd>
        </div>
      </dl>

      {p.noteHash !== zeroHash && <SealedNote hash={p.noteHash} owner={p.owner} />}

      {status === "claimable" && (
        <div className="mt-4">
          <p className="mb-3 text-sm text-muted">
            ECDSA is now broken, so Canary doesn't trust it: the claim needs your ML-DSA-87 signature, checked on-chain by pqcVerify. The payout goes to your
            connected account.
          </p>
          <PQAuthorizeButton
            pool={p.pool.address}
            action="CLAIM_PAYOUT"
            owner={p.owner}
            params={{ types: [{ type: "uint256" }, { type: "address" }], values: [p.id, p.owner] }}
            label={`Claim ${fmtQor(p.coverAmount)}`}
            build={(deadline, sig) => ({ address: p.pool.address, abi: coverPoolAbi, functionName: "claimPayout", args: [p.id, p.owner, deadline, sig] })}
          />
        </div>
      )}
      {status === "expirable" && (
        <div className="mt-4">
          <Button
            variant="secondary"
            disabled={exp.state.status === "signing" || exp.state.status === "confirming"}
            onClick={() => void exp.send({ address: p.pool.address, abi: coverPoolAbi, functionName: "expire", args: [p.id] })}
          >
            Expire (release the pool's capacity)
          </Button>
          <TxStatus state={exp.state} />
        </div>
      )}
    </li>
  );
}

/** The policy's QoreSeal note (D-016): only its hash is on-chain; the envelope is kept in the browser that sealed it. */
function SealedNote({ hash, owner }: { hash: `0x${string}`; owner: string }) {
  const text = loadNote(hash);
  const [matches, setMatches] = useState<boolean | null>(null);
  useEffect(() => {
    if (text) void noteHashOf(text).then((h) => setMatches(h.toLowerCase() === hash.toLowerCase())).catch(() => setMatches(false));
  }, [text, hash]);
  const name = demoAccounts.find((a) => a.evm.toLowerCase() === owner.toLowerCase())?.name ?? "<owner>";
  return (
    <div className="mt-4 rounded-xl border border-ok/25 bg-ok/[0.05] p-4 text-sm">
      <div className="font-semibold">🔒 Sealed note (QoreSeal · ML-KEM-1024)</div>
      <p className="mt-1 text-muted">
        Encrypted to the owner's post-quantum KEM key; only its hash is on-chain: <span className="font-mono break-all">{hash}</span>
      </p>
      {text ? (
        <div className="mt-3 space-y-2">
          <p className={matches ? "text-ok" : matches === false ? "text-bad" : "text-muted"}>
            {matches ? "✓ The envelope saved in this browser matches the on-chain hash." : matches === false ? "✗ The saved envelope doesn't match the on-chain hash." : "Checking the saved envelope…"}
          </p>
          <p className="text-muted">Only the owner can read it, with their key (Copy copies the full {text.length.toLocaleString("en-US")}-character envelope):</p>
          <Code display={`pnpm seal:open --account ${name} --envelope ${shortEnvelope(text)}`}>{`pnpm seal:open --account ${name} --envelope ${text}`}</Code>
        </div>
      ) : (
        <p className="mt-2 text-muted">The envelope was sealed in another browser; its holder can open it with <span className="font-mono">pnpm seal:open</span>.</p>
      )}
    </div>
  );
}

