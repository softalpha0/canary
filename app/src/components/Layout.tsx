import { NavLink, Outlet } from "react-router-dom";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { canaryTargets, config, pools, qoreTestnet } from "../config";
import { useCanaries, useNow, usePoolConfig, usePoolState, useWindow } from "../hooks/useChain";
import { useQorex } from "../hooks/useQorex";
import { fmtCountdown, fmtDateTime, shortAddr, toQor1 } from "../lib/format";
import { Button } from "./ui";

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <DeadBanners />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-line px-4 py-6 text-center text-sm text-muted">
        Testnet demonstration. Not insurance. No real funds. ·{" "}
        <a className="underline hover:text-fg" href={config.repoUrl} target="_blank" rel="noreferrer">
          Source
        </a>{" "}
        ·{" "}
        <NavLink className="underline hover:text-fg" to="/admin">
          Admin
        </NavLink>
      </footer>
    </div>
  );
}

const nav = [
  ["/", "Home"],
  ["/setup", "Setup"],
  ["/pool/1", "Test pool"],
  ["/pool/0", "Real pool"],
  ["/policies", "My cover"],
  ["/activity", "Activity"],
] as const;

function TopBar() {
  return (
    <header className="border-b border-line bg-panel/80">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <NavLink to="/" className="flex items-center gap-2 text-xl font-bold text-canary">
          <span aria-hidden>🐤</span> Canary
        </NavLink>
        <nav aria-label="Main" className="flex flex-wrap gap-1">
          {nav.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) => `rounded-md px-3 py-1.5 text-sm ${isActive ? "bg-white/10 text-fg" : "text-muted hover:text-fg"}`}
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">QoreChain Testnet</span>
          <WindowChip />
          <QorexChip />
          <WalletButton />
        </div>
      </div>
    </header>
  );
}

function WalletButton() {
  const { address, chainId, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  if (!isConnected) {
    const c = connectors[0];
    return (
      <Button className="py-1.5 text-sm" disabled={!c || isPending} onClick={() => c && connect({ connector: c })}>
        {c ? "Connect wallet" : "No EVM wallet"}
      </Button>
    );
  }
  if (chainId !== qoreTestnet.id) {
    return (
      <Button variant="danger" className="py-1.5 text-sm" onClick={() => switchChain({ chainId: qoreTestnet.id })}>
        Wrong network: switch
      </Button>
    );
  }
  return (
    <button
      className="rounded-full border border-line px-3 py-1 font-mono text-xs hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-white"
      title="Disconnect"
      aria-label={`EVM account ${address}. Click to disconnect.`}
      onClick={() => disconnect()}
    >
      EVM {shortAddr(address!)}
    </button>
  );
}

function QorexChip() {
  const q = useQorex();
  if (!q.installed) return <span className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">QoreX: not found</span>;
  if (!q.qor1)
    return (
      <button className="rounded-full border border-line px-2.5 py-1 text-xs text-muted hover:text-fg" onClick={() => void q.connect()}>
        {q.connecting ? "QoreX: connecting…" : "Connect QoreX"}
      </button>
    );
  return <span className="rounded-full border border-line px-2.5 py-1 font-mono text-xs">QoreX {shortAddr(q.qor1)}</span>;
}

function WindowChip() {
  const { address } = useAccount();
  const qor1 = address ? toQor1(address) : undefined;
  const { data: w } = useWindow(qor1);
  if (!address || !w) return null;
  const scoped = w.allowedTargets.length > 0;
  const inScope = canaryTargets.length === 0 || !scoped || canaryTargets.every((t) => w.allowedTargets.some((a) => a.toLowerCase() === t.toLowerCase()));
  let tone = "border-ok/50 text-ok";
  let text = `Window: ${w.remainingTxs} txs left`;
  if (!w.found || !w.live) {
    tone = "border-bad/50 text-bad";
    text = w.found ? "Window used up" : "No window";
  } else if (!inScope) {
    tone = "border-warn/50 text-warn";
    text = "Window: wrong targets";
  } else if (w.remainingTxs < 5n || w.remainingBlocks < 300n) {
    tone = "border-warn/50 text-warn";
    text = `Window low: ${w.remainingTxs} txs, ${w.remainingBlocks} blocks`;
  }
  return (
    <NavLink to="/setup" className={`rounded-full border px-2.5 py-1 text-xs ${tone}`}>
      {text}
    </NavLink>
  );
}

function DeadBanners() {
  const { data: canaries } = useCanaries();
  const dead = canaries?.filter((c) => c.dead) ?? [];
  if (dead.length === 0) return null;
  return (
    <div role="alert" aria-live="assertive">
      {dead.map((c) => (
        <DeadBanner key={c.id} canaryId={c.id} label={c.label} deadAt={c.deadAt} />
      ))}
    </div>
  );
}

function DeadBanner({ canaryId, label, deadAt }: { canaryId: number; label: string; deadAt: bigint }) {
  const pool = pools.find((p) => p.canaryId === canaryId);
  const { data: cfg } = usePoolConfig(pool);
  const { data: st } = usePoolState(pool);
  const now = useNow();
  const closesAt = cfg ? deadAt + cfg.claimWindow : undefined;
  return (
    <div className="bg-bad px-4 py-3 text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1">
        <strong>☠ DEAD: {label}</strong>
        <span>ECDSA signature proven at {fmtDateTime(deadAt)}.</span>
        {closesAt !== undefined &&
          (st?.settled || now > closesAt ? (
            <span>Claim window closed.</span>
          ) : (
            <span>
              Claims close in <span className="font-mono font-bold">{fmtCountdown(closesAt - now)}</span>.
            </span>
          ))}
        <NavLink to="/policies" className="ml-auto rounded bg-white px-3 py-1 text-sm font-semibold text-bad">
          Claim my cover
        </NavLink>
      </div>
    </div>
  );
}
