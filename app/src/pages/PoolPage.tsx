import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { zeroHash, type Address } from "viem";
import { useAccount } from "wagmi";
import { PQAuthorizeButton } from "../components/PQAuthorizeButton";
import { Button, Card, Field, Notice, Stat, TxStatus, inputCls } from "../components/ui";
import { pools, type PoolRef } from "../config";
import { coverPoolAbi } from "../generated/abis";
import { useKeyStatus, useNow, usePoolConfig, usePoolState, usePosition, type PoolConfig, type PoolState } from "../hooks/useChain";
import { useSendTx } from "../hooks/useSendTx";
import { publicClient } from "../lib/chain";
import { fmtBps, fmtCountdown, fmtDateTime, fmtDuration, fmtQor, parseQor, shortAddr, toEvm } from "../lib/format";
import { requestStatus } from "../lib/policy";
import { MODE_QOREX } from "../lib/pqmessage";
import { useQorex } from "../hooks/useQorex";
import { quotePremium } from "../lib/premium";
import { MAX_NOTE_LENGTH, fetchOwnerKemKey, sealNote, storeNote } from "../lib/seal";
import { demoAccounts } from "../generated/accounts";
import { StatusPulse } from "./Home";

export function PoolPage() {
  const id = Number(useParams().id);
  const pool = pools.find((p) => p.id === id);
  const { data: cfg } = usePoolConfig(pool);
  const { data: st, error } = usePoolState(pool);
  const { address: evm } = useAccount();
  const q = useQorex();
  const qorexAddr = q.qor1 ? (toEvm(q.qor1) as Address) : undefined;
  const [useQorexOwner, setUseQorexOwner] = useState(true);
  const actingOwner = cfg?.msgMode === MODE_QOREX && qorexAddr && useQorexOwner ? qorexAddr : evm;

  if (!pool) {
    return (
      <Notice tone="warn">
        {pools.length === 0 ? "Canary's contracts aren't deployed yet. Run pnpm deploy:testnet, then pnpm --filter app sync." : `No pool #${id}. Pool 0 is the real canary's, pool 1 the test canary's.`}
      </Notice>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-xs font-semibold uppercase tracking-[0.16em] text-canary">Cover pool · {pool.canaryId === 1 ? "test canary" : "real canary"}</div>
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-4xl font-extrabold tracking-tight">{pool.label}</h1>
        {st && <StatusPulse dead={st.dead} />}
        {st?.paused && <span className="rounded-full bg-warn/15 px-3 py-1 text-sm font-semibold text-warn">New cover paused</span>}
        <Link to={`/canary/${pool.canaryId}`} className="text-sm text-muted underline hover:text-fg">
          About this canary
        </Link>
      </div>
      {error && <Notice tone="bad">The testnet RPC didn't answer. Retrying every few seconds…</Notice>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Total assets" value={fmtQor(st?.totalAssets)} />
        <Stat label="Active cover" value={fmtQor(st?.activeCover)} />
        <Stat label="Free capital" value={fmtQor(st?.freeAssets)} />
        <Stat label="Utilisation" value={st ? fmtBps(st.utilisationBps) : "…"} />
        <Stat label="Share price" value={st ? fmtQor(st.sharePrice * 1000n, 6) : "…"} hint="per 10²¹ shares (1 QOR at launch)" />
        <Stat label="Premium rate" value={st ? `${fmtBps(st.premiumRateBps)}/yr` : "…"} />
      </div>
      {st && (
        <div aria-label={`Utilisation ${fmtBps(st.utilisationBps)}`}>
          <div className="mb-1.5 flex justify-between text-xs text-muted">
            <span>Capital backing active cover</span>
            <span className="font-mono">{fmtBps(st.utilisationBps)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className={`h-full rounded-full ${st.dead ? "bg-bad" : "bg-gradient-to-r from-canary to-[#ffe27a]"}`}
              style={{ width: `${Math.min(100, Math.max(st.utilisationBps > 0n ? 2 : 0, Number(st.utilisationBps) / 100))}%` }}
            />
          </div>
        </div>
      )}

      {cfg && st && (
        <div className="grid gap-6 lg:grid-cols-2">
          <OwnerCtx.Provider value={actingOwner}>
            <div className="lg:col-span-2">
              <ActAs cfg={cfg} evm={evm} qorex={qorexAddr} useQorexOwner={useQorexOwner} setUseQorexOwner={setUseQorexOwner} />
            </div>
            <LpPanel pool={pool} cfg={cfg} st={st} />
            <CoverPanel pool={pool} cfg={cfg} st={st} />
          </OwnerCtx.Provider>
        </div>
      )}
    </div>
  );
}

/**
 * Whose shares / policies this page acts for. Normally the EVM wallet. On a QoreX-mode pool (msgMode 1, D-015) with
 * QoreX connected, it can be the QoreX account: QoreX holds the post-quantum key and signs, the EVM wallet only
 * submits and pays gas (plan 02: "QoreX holds the owner's PQ key, MetaMask submits").
 */
const OwnerCtx = createContext<Address | undefined>(undefined);

function useOwner() {
  const { address: evm } = useAccount();
  const owner = useContext(OwnerCtx) ?? evm;
  const key = useKeyStatus(owner);
  return { address: owner, evm, keyOk: key.data?.usable ?? false, keyKnown: !!key.data };
}

function ActAs({ cfg, evm, qorex, useQorexOwner, setUseQorexOwner }: { cfg: PoolConfig; evm?: Address; qorex?: Address; useQorexOwner: boolean; setUseQorexOwner: (v: boolean) => void }) {
  const q = useQorex();
  if (cfg.msgMode !== MODE_QOREX) return null;
  const opt = (active: boolean) =>
    `rounded-lg px-3 py-2 text-left text-sm transition ${active ? "bg-canary text-ink" : "border border-line hover:bg-white/5"}`;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-canary/30 bg-canary/[0.06] p-4">
      <div className="mr-auto max-w-xl">
        <div className="font-semibold">⚛ This pool accepts QoreX signatures</div>
        <p className="text-sm text-muted">
          Act as your QoreX account: QoreX signs withdrawals and claims with its ML-DSA-87 key; your EVM wallet only submits and pays gas.
        </p>
      </div>
      {!q.installed ? (
        <span className="text-sm text-muted">QoreX not found in this browser</span>
      ) : !qorex ? (
        <Button variant="secondary" disabled={q.connecting} onClick={() => void q.connect()}>
          {q.connecting ? "Connecting…" : "Connect QoreX"}
        </Button>
      ) : (
        <div role="radiogroup" aria-label="Act as" className="flex flex-wrap gap-2">
          <button role="radio" aria-checked={useQorexOwner} className={opt(useQorexOwner)} onClick={() => setUseQorexOwner(true)}>
            QoreX <span className="font-mono">{shortAddr(qorex)}</span>
          </button>
          <button role="radio" aria-checked={!useQorexOwner} className={opt(!useQorexOwner)} onClick={() => setUseQorexOwner(false)} disabled={!evm}>
            EVM wallet <span className="font-mono">{evm ? shortAddr(evm) : "—"}</span>
          </button>
        </div>
      )}
    </div>
  );
}

function KeyWarning({ keyKnown, keyOk, address }: { keyKnown: boolean; keyOk: boolean; address?: Address }) {
  const { address: evm } = useAccount();
  if (!evm || !address) return <Notice>Connect your EVM wallet to use this panel.</Notice>;
  if (keyKnown && !keyOk)
    return (
      <Notice tone="warn">
        This account has no registered, proven ML-DSA-87 key, so the pool will refuse it. Finish <Link className="underline" to="/setup">Setup step 4</Link> first.
      </Notice>
    );
  return null;
}

// ------------------------------------------------------------------ LP

function LpPanel({ pool, cfg, st }: { pool: PoolRef; cfg: PoolConfig; st: PoolState }) {
  const { address, keyOk, keyKnown } = useOwner();
  const { data: pos } = usePosition(pool, address);
  const [amount, setAmount] = useState("");
  const dep = useSendTx();
  const value = parseQor(amount);
  const unlocked = pos ? pos.shares - pos.locked : 0n;

  return (
    <Card title="Provide liquidity">
      <div className="space-y-5">
        <KeyWarning address={address} keyOk={keyOk} keyKnown={keyKnown} />

        <div className="space-y-3">
          <Field label="Deposit (QOR)" hint={`Minimum ${fmtQor(cfg.minDeposit)}. You earn every premium paid into this pool, and your capital backs its cover.`}>
            <input className={inputCls} inputMode="decimal" placeholder="1.0" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Button
            disabled={!address || !value || value < cfg.minDeposit || st.dead || dep.state.status === "signing" || dep.state.status === "confirming"}
            onClick={() =>
              void dep.send({ address: pool.address, abi: coverPoolAbi, functionName: "deposit", args: [address!], value }).then((h) => h && setAmount(""))
            }
          >
            {st.dead ? "Deposits closed (canary dead)" : "Deposit"}
          </Button>
          <TxStatus state={dep.state} />
        </div>

        {address && pos && (
          <div className="rounded-lg bg-black/20 p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-muted">My position</div>
                <div className="font-mono text-lg">{fmtQor(pos.value)}</div>
              </div>
              <div>
                <div className="text-muted">Locked in requests</div>
                <div className="font-mono">{fmtQor((pos.locked * st.sharePrice) / 10n ** 18n)}</div>
              </div>
            </div>
          </div>
        )}

        {address && pos && unlocked > 0n && <RequestWithdraw pool={pool} cfg={cfg} st={st} owner={address} unlocked={unlocked} />}

        {address && pos && pos.requests.length > 0 && (
          <div>
            <h3 className="mb-2 font-semibold">My withdrawal requests</h3>
            <ul className="space-y-3">
              {pos.requests
                .slice()
                .reverse()
                .map((r) => (
                  <RequestRow key={r.id.toString()} pool={pool} st={st} owner={address} r={r} />
                ))}
            </ul>
          </div>
        )}
      </div>
    </Card>
  );
}

function RequestWithdraw({ pool, cfg, st, owner, unlocked }: { pool: PoolRef; cfg: PoolConfig; st: PoolState; owner: Address; unlocked: bigint }) {
  const maxValue = (unlocked * st.sharePrice) / 10n ** 18n;
  const [text, setText] = useState("");
  const [useMax, setUseMax] = useState(true);
  const typed = parseQor(text);
  // QOR → shares at the current price, never more than the unlocked shares.
  const shares = useMax ? unlocked : typed && st.sharePrice > 0n ? minBig((typed * 10n ** 18n) / st.sharePrice, unlocked) : 0n;
  const est = (shares * st.sharePrice) / 10n ** 18n;
  return (
    <div className="space-y-3 border-t border-line pt-4">
      <h3 className="font-semibold">Request a withdrawal</h3>
      <Field
        label="Amount (QOR)"
        hint={`Up to ${fmtQor(maxValue)}. Shares lock now and can be withdrawn after the ${fmtDuration(cfg.cooldown)} cooldown; they stay exposed to payouts while locked.`}
      >
        <div className="flex gap-2">
          <input
            className={inputCls}
            inputMode="decimal"
            placeholder={useMax ? `All: ${fmtQor(maxValue)}` : "0.5"}
            value={useMax ? "" : text}
            onChange={(e) => {
              setUseMax(false);
              setText(e.target.value);
            }}
          />
          <Button variant={useMax ? "primary" : "secondary"} onClick={() => setUseMax(true)}>
            Max
          </Button>
        </div>
      </Field>
      <p className="text-xs text-muted">
        Locks {shares.toString()} shares ≈ {fmtQor(est)}.
      </p>
      <PQAuthorizeButton
        pool={pool.address}
        action="REQUEST_WITHDRAW"
        owner={owner}
        params={{ types: [{ type: "uint256" }], values: [shares] }}
        label="Request withdrawal (ML-DSA signed)"
        disabled={shares <= 0n}
        build={(deadline, sig) => ({ address: pool.address, abi: coverPoolAbi, functionName: "requestWithdraw", args: [owner, shares, deadline, sig] })}
      />
    </div>
  );
}

const minBig = (a: bigint, b: bigint) => (a < b ? a : b);

function RequestRow({ pool, st, owner, r }: { pool: PoolRef; st: PoolState; owner: Address; r: { id: bigint; shares: bigint; unlockAt: bigint; closed: boolean; owner: Address } }) {
  const now = useNow();
  const s = requestStatus(r, now);
  const est = (r.shares * st.sharePrice) / 10n ** 18n;
  return (
    <li className="rounded-lg border border-line p-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-mono">#{r.id.toString()}</span>
        <span>≈ {fmtQor(est)}</span>
        <span className={s === "ready" ? "text-ok" : "text-muted"}>
          {s === "closed" ? "Closed" : s === "cooling" ? `Unlocks in ${fmtCountdown(r.unlockAt - now)} (${fmtDateTime(r.unlockAt)})` : "Ready to withdraw"}
        </span>
      </div>
      {s !== "closed" && (
        <div className="mt-3 flex flex-wrap gap-3">
          <PQAuthorizeButton
            pool={pool.address}
            action="EXECUTE_WITHDRAW"
            owner={owner}
            params={{ types: [{ type: "uint256" }, { type: "address" }], values: [r.id, owner] }}
            label={s === "ready" ? "Withdraw to my account" : "Withdraw (after cooldown)"}
            disabled={s !== "ready" || est > st.freeAssets}
            build={(deadline, sig) => ({ address: pool.address, abi: coverPoolAbi, functionName: "executeWithdraw", args: [owner, r.id, owner, deadline, sig] })}
          />
          <PQAuthorizeButton
            pool={pool.address}
            action="CANCEL_WITHDRAW"
            owner={owner}
            variant="secondary"
            params={{ types: [{ type: "uint256" }], values: [r.id] }}
            label="Cancel request"
            build={(deadline, sig) => ({ address: pool.address, abi: coverPoolAbi, functionName: "cancelWithdraw", args: [owner, r.id, deadline, sig] })}
          />
        </div>
      )}
      {s === "ready" && est > st.freeAssets && (
        <p className="mt-2 text-xs text-warn">Only {fmtQor(st.freeAssets)} is free right now (the rest backs active cover). Wait for policies to expire.</p>
      )}
    </li>
  );
}

// ------------------------------------------------------------------ cover

const UNITS = { minutes: 60n, hours: 3600n, days: 86_400n } as const;
type Unit = keyof typeof UNITS;

function CoverPanel({ pool, cfg, st }: { pool: PoolRef; cfg: PoolConfig; st: PoolState }) {
  const { address, keyOk, keyKnown } = useOwner();
  const [amount, setAmount] = useState("");
  const [n, setN] = useState(cfg.minDuration < 3600n ? "10" : "30");
  const [unit, setUnit] = useState<Unit>(cfg.minDuration < 3600n ? "minutes" : "days");
  const buy = useSendTx();
  const cover = parseQor(amount);
  const duration = /^\d+$/.test(n) ? BigInt(n) * UNITS[unit] : 0n;
  const durOk = duration >= cfg.minDuration && duration <= cfg.maxDuration;
  const premium = cover && durOk ? quotePremium(cover, st.premiumRateBps, duration) : undefined;
  const capacity = premium !== undefined ? st.totalAssets + premium - st.activeCover : st.freeAssets;
  const fits = cover !== undefined && cover <= capacity;
  const blocked = st.dead ? "Cover closed (canary dead)" : st.paused ? "New cover paused" : undefined;
  // QoreSeal (D-016): an optional note, sealed in the browser to the owner's ML-KEM-1024 key; only its hash goes on-chain.
  const [note, setNote] = useState("");
  const [noteErr, setNoteErr] = useState<string | null>(null);
  const kem = useQuery({ queryKey: ["kem", address], enabled: !!address, staleTime: 60_000, queryFn: () => fetchOwnerKemKey(address!) });
  const demo = address ? demoAccounts.find((a) => a.evm.toLowerCase() === address.toLowerCase())?.name : undefined;

  async function onBuy() {
    if (!cover || !address) return;
    setNoteErr(null);
    let noteHash: `0x${string}` = zeroHash;
    let sealed: { text: string; hash: `0x${string}` } | undefined;
    if (note.trim()) {
      if (!kem.data) return setNoteErr("The owner has no QoreSeal key registered, so the note can't be sealed. Remove the note or register a key first.");
      sealed = await sealNote(kem.data, note.trim());
      noteHash = sealed.hash;
    }
    // Pay exactly what the contract quotes now (the rate could change between render and click).
    const value = await publicClient.readContract({ address: pool.address, abi: coverPoolAbi, functionName: "quotePremium", args: [cover, duration] });
    const h = await buy.send({ address: pool.address, abi: coverPoolAbi, functionName: "buyCover", args: [address, cover, duration, noteHash], value });
    if (h) {
      if (sealed) storeNote(sealed.hash, sealed.text);
      setAmount("");
      setNote("");
    }
  }

  return (
    <Card title="Buy cover">
      <div className="space-y-4">
        <KeyWarning address={address} keyOk={keyOk} keyKnown={keyKnown} />
        <p className="text-sm text-muted">
          If the canary dies while your policy is active, you can claim the full amount with your ML-DSA-87 signature within{" "}
          {fmtDuration(cfg.claimWindow)}.
        </p>
        <Field label="Cover amount (QOR)" hint={`Pool can back about ${fmtQor(capacity)} more.`}>
          <input className={inputCls} inputMode="decimal" placeholder="1.0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field
          label="Private note (optional, sealed with QoreSeal)"
          hint={
            kem.data ? (
              "Encrypted in your browser with ML-KEM-1024 (FIPS 203) to the owner's key in QoreChain's KEM registry. Only its hash goes on-chain."
            ) : !address ? (
              "Connect your wallet. Notes are encrypted with ML-KEM-1024 to your key in QoreChain's KEM registry; only their hash goes on-chain."
            ) : kem.isLoading ? (
              "Checking the owner's QoreSeal key…"
            ) : (
              <>
                {demo ? (
                  <>
                    No QoreSeal (ML-KEM-1024) key registered for this account yet: <span className="font-mono">pnpm seal:register --account {demo}</span>
                  </>
                ) : (
                  "This account has no QoreSeal (ML-KEM-1024) key in QoreChain's KEM registry, so notes are off. Cover works without one."
                )}
              </>
            )
          }
        >
          <textarea
            className={`${inputCls} min-h-[72px] font-sans text-sm`}
            maxLength={MAX_NOTE_LENGTH}
            disabled={!kem.data}
            placeholder={kem.data ? "e.g. which wallet this protects, who to call if it pays out" : "Needs a registered QoreSeal key"}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        {noteErr && <p className="text-sm text-bad">{noteErr}</p>}
        <Field label="Duration" hint={`Between ${fmtDuration(cfg.minDuration)} and ${fmtDuration(cfg.maxDuration)}.`}>
          <div className="flex gap-2">
            <input className={inputCls} inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} aria-label="Duration amount" />
            <select className={`${inputCls} w-40`} value={unit} onChange={(e) => setUnit(e.target.value as Unit)} aria-label="Duration unit">
              {Object.keys(UNITS).map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </Field>
        <div className="rounded-lg bg-black/20 p-4">
          <div className="text-sm text-muted">Premium</div>
          <div className="font-mono text-2xl text-canary">{premium !== undefined ? fmtQor(premium, 8) : "—"}</div>
          <div className="text-xs text-muted">
            {fmtBps(st.premiumRateBps)} a year, pro rata, rounded up{!durOk && n ? ": duration out of range" : ""}
          </div>
        </div>
        {cover !== undefined && !fits && <p className="text-sm text-warn">That's more than the pool can back. Lower the amount.</p>}
        <Button
          disabled={!address || !cover || !durOk || !fits || !!blocked || buy.state.status === "signing" || buy.state.status === "confirming"}
          onClick={() => void onBuy()}
        >
          {blocked ?? "Buy cover"}
        </Button>
        <TxStatus state={buy.state} />
        {buy.state.status === "done" && (
          <p className="text-sm">
            <Link to="/policies" className="underline">
              See it in My cover
            </Link>
          </p>
        )}
      </div>
    </Card>
  );
}
