import type { ReactNode } from "react";
import { useAccount, useConnect, useSwitchChain } from "wagmi";
import { Badge, Button, Code, Notice } from "../components/ui";
import { canaryTargets, config, isDeployed, qoreTestnet } from "../config";
import { demoAccounts } from "../generated/accounts";
import { useBalance, useKeyStatus, useWindow } from "../hooks/useChain";
import { useQorex } from "../hooks/useQorex";
import { preferredConnector } from "../wagmi";
import { fmtQor, toEvm, toQor1 } from "../lib/format";

type Tone = "ok" | "bad" | "warn" | "pending";

const FAUCET_URL = "https://dashboard.qorechain.io/faucet";

function Step({ n, title, tone, status, children }: { n: number; title: string; tone: Tone; status: string; children?: ReactNode }) {
  const icon = { ok: "✓", bad: "✗", warn: "!", pending: "…" }[tone];
  const badge = { ok: "ok", bad: "bad", warn: "warn", pending: "muted" } as const;
  return (
    <li className="rounded-2xl border border-line bg-gradient-to-b from-white/[0.035] to-transparent p-6">
      <div className="flex flex-wrap items-center gap-3">
        <span
          aria-hidden
          className={`flex h-8 w-8 items-center justify-center rounded-full font-bold ${
            tone === "ok" ? "bg-ok/20 text-ok" : tone === "bad" ? "bg-bad/20 text-bad" : tone === "warn" ? "bg-warn/20 text-warn" : "bg-white/10 text-muted"
          }`}
        >
          {icon}
        </span>
        <h2 className="text-lg font-semibold">
          {n}. {title}
        </h2>
        <Badge tone={badge[tone]}>{status}</Badge>
      </div>
      {children && <div className="mt-3 space-y-3 text-sm break-words sm:pl-11">{children}</div>}
    </li>
  );
}

export function Setup() {
  const { address, chainId, isConnected } = useAccount();
  const { connect, connectors } = useConnect();
  const wallet = preferredConnector(connectors);
  const { switchChain } = useSwitchChain();
  const q = useQorex();
  const qor1 = address ? toQor1(address) : undefined;
  const key = useKeyStatus(address);
  const win = useWindow(qor1);
  const bal = useBalance(address);
  const demo = address ? demoAccounts.find((a) => a.evm.toLowerCase() === address.toLowerCase()) : undefined;
  const acct = demo?.name ?? "<name>";
  const trackB = config.msgMode === 0;

  // 1. EVM wallet
  const onChain = isConnected && chainId === qoreTestnet.id;
  // 3. QoreX == EVM
  const qorexEvm = q.qor1 ? safeEvm(q.qor1) : undefined;
  const same = !!address && !!qorexEvm && qorexEvm.toLowerCase() === address.toLowerCase();
  // 5. window
  const w = win.data;
  const listsAll =
    !!w && w.allowedTargets.length > 0 && canaryTargets.every((t) => w.allowedTargets.some((a) => a.toLowerCase() === t.toLowerCase()));
  const winOk = !!w && w.found && w.live && (listsAll || !isDeployed);
  const targetsArg = canaryTargets.join(",");
  const required = [onChain, !!key.data?.usable, winOk];
  const ready = required.filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight">Set up your account</h1>
        <p className="mt-2 max-w-3xl text-muted">
          QoreChain admits an EVM transaction only from an account with a registered ML-DSA-87 key and an open EVM window. Canary also needs that key to
          authorise withdrawals and claims. Each check below is live.
        </p>
        <div className="mt-6 max-w-xl" aria-label={`${ready} of 3 required checks ready`}>
          <div className="mb-1.5 flex justify-between text-sm">
            <span className={ready === 3 ? "font-semibold text-ok" : "text-muted"}>{ready === 3 ? "✓ Ready to use Canary" : "Required checks (1, 4 and 5)"}</span>
            <span className="font-mono text-muted">{ready} / 3</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
            <div className={`h-full rounded-full transition-all ${ready === 3 ? "bg-ok" : "bg-canary"}`} style={{ width: `${(ready / 3) * 100}%` }} />
          </div>
        </div>
      </div>

      <ol className="space-y-4">
        <Step n={1} title="EVM wallet on QoreChain Testnet (9800)" tone={onChain ? "ok" : "bad"} status={onChain ? "Connected" : isConnected ? "Wrong network" : "Not connected"}>
          {!isConnected && (
            <>
              <p>Connect MetaMask (or another injected EVM wallet) with an eth_secp256k1 account, coin type 60.</p>
              <Button disabled={!wallet} onClick={() => wallet && connect({ connector: wallet })}>
                {wallet ? `Connect ${wallet.id === "injected" ? "wallet" : wallet.name}` : "No EVM wallet found: install MetaMask"}
              </Button>
            </>
          )}
          {isConnected && !onChain && (
            <>
              <p>Your wallet is on chain {chainId}. Switch to QoreChain Testnet (EVM chain 9800); the wallet will offer to add it.</p>
              <Button onClick={() => switchChain({ chainId: qoreTestnet.id })}>Switch to QoreChain Testnet</Button>
            </>
          )}
          {onChain && (
            <p className="text-muted">
              <span className="font-mono break-all">{address}</span> = <span className="font-mono break-all">{qor1}</span>
              {demo && <> (demo account <b>{demo.name}</b>)</>}. Balance {fmtQor(bal.data)}.
            </p>
          )}
          {onChain && bal.data !== undefined && bal.data < 10n ** 17n * 5n && (
            <Notice tone="warn">
              This account has under 0.5 QOR, which isn't enough for gas, deposits or cover. Get free test QOR from the{" "}
              <a className="font-semibold underline hover:text-fg" href={FAUCET_URL} target="_blank" rel="noreferrer">
                QoreChain testnet faucet ↗
              </a>{" "}
              (100 QOR per day) and send it to <span className="font-mono">{qor1}</span>. It can take a few minutes to arrive.
            </Notice>
          )}
        </Step>

        <Step
          n={2}
          title="QoreX extension connected"
          tone={q.qor1 && q.signArbitrary ? "ok" : trackB ? "warn" : "bad"}
          status={q.qor1 ? (q.signArbitrary ? "Connected" : "No signArbitrary") : q.installed ? "Not connected" : "Not installed"}
        >
          {trackB && (
            <Notice>
              Optional for now: no QoreX signing encoding was proven on testnet, so Canary signs with the Canary CLI (Track B). QoreX is checked here so
              the app can use it once that's settled.
            </Notice>
          )}
          {!q.installed && <p>Install the QoreX desktop extension, unlock it, then reload this page.</p>}
          {q.installed && !q.qor1 && (
            <Button variant="secondary" disabled={q.connecting} onClick={() => void q.connect()}>
              {q.connecting ? "Connecting…" : "Connect QoreX"}
            </Button>
          )}
          {q.error && <p className="text-bad">{q.error}</p>}
          {q.qor1 && <p className="font-mono text-muted">{q.qor1}</p>}
        </Step>

        <Step
          n={3}
          title="QoreX account is the same as the EVM account"
          tone={same ? "ok" : !q.qor1 || !address ? (trackB ? "warn" : "pending") : trackB ? "warn" : "bad"}
          status={same ? "Same account" : !q.qor1 || !address ? "Connect both first" : "Different accounts"}
        >
          {q.qor1 && address && !same && (
            <p>
              QoreX holds <span className="font-mono">{q.qor1}</span> (= <span className="font-mono">{qorexEvm}</span>) but the EVM wallet is{" "}
              <span className="font-mono">{address}</span>. Pick the same account in both: the <span className="font-mono">qor1…</span> and{" "}
              <span className="font-mono">0x…</span> forms are the same 20 bytes.
            </p>
          )}
        </Step>

        <Step
          n={4}
          title="ML-DSA-87 key registered with proof of possession"
          tone={!address ? "pending" : key.data?.usable ? "ok" : key.isLoading ? "pending" : "bad"}
          status={!address ? "Connect first" : key.isLoading ? "Checking…" : key.data?.usable ? "Registered and proven" : key.data?.registered ? "Not proven" : "Not registered"}
        >
          {address && key.data && (
            <p className="text-muted">
              pqcKeyStatus: registered={String(key.data.registered)}, algorithm={key.data.algorithmId} {key.data.algorithmId === 1 && "(ML-DSA-87)"}, pubkey=
              {Math.max(0, (key.data.pubkey.length - 2) / 2)} bytes, possessionProven={String(key.data.proven)}
            </p>
          )}
          {address && key.data && !key.data.usable && (
            <>
              <p>Register the account's canonical ML-DSA-87 key with proof of possession (classical-signed bootstrap, then everything else is hybrid):</p>
              <Code>{`pnpm accounts register ${acct}`}</Code>
            </>
          )}
          {key.error && <p className="text-bad">The testnet RPC didn't answer. Retrying…</p>}
        </Step>

        <Step
          n={5}
          title="Scoped EVM window open for Canary's contracts"
          tone={!address ? "pending" : win.isLoading ? "pending" : winOk ? "ok" : "bad"}
          status={
            !address ? "Connect first" : win.isLoading ? "Checking…" : !w?.found ? "No window" : !w.live ? "Used up or expired" : !listsAll && isDeployed ? "Wrong targets" : "Open"
          }
        >
          {w?.found && (
            <ul className="grid gap-2 text-muted sm:grid-cols-3">
              <li>
                Blocks left: <span className="font-mono text-fg">{w.remainingBlocks.toString()}</span>
              </li>
              <li>
                Txs left: <span className="font-mono text-fg">{`${w.remainingTxs} / ${w.maxTxs}`}</span>
              </li>
              <li>
                Value left: <span className="font-mono text-fg">{(Number(w.remainingValue) / 1e6).toFixed(3)} QOR</span>
              </li>
              <li className="sm:col-span-3">
                Targets:{" "}
                <span className="font-mono break-all text-fg">{w.allowedTargets.length ? w.allowedTargets.join(", ") : w.nativeOnly ? "native transfers only" : "any (unscoped)"}</span>
              </li>
            </ul>
          )}
          {!isDeployed && <Notice tone="warn">Canary's contracts aren't deployed yet, so there are no targets to scope to.</Notice>}
          {address && !winOk && isDeployed && (
            <>
              <p>
                Open a window scoped to Canary's registry and both pools. The default targets come from <span className="font-mono">deployments/testnet.json</span>:
              </p>
              <Code>{`pnpm window open-scoped --account ${acct}`}</Code>
              <p className="text-muted">Or with the chain CLI (maxValue in uqor covers value plus the max fee of every tx):</p>
              <Code>{`qorechaind tx pqc open-evm-window 17280 100 50000000 --allowed-targets ${targetsArg} --from ${qor1 ?? "<qor1…>"} --chain-id ${config.cosmosChainId}`}</Code>
            </>
          )}
        </Step>
      </ol>
    </div>
  );
}

function safeEvm(qor1: string): string | undefined {
  try {
    return toEvm(qor1);
  } catch {
    return undefined;
  }
}
