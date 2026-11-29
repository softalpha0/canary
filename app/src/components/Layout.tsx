import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { canaryTargets, config, pools, qoreTestnet } from "../config";
import { useCanaries, useNow, usePoolConfig, usePoolState, useWindow } from "../hooks/useChain";
import { useQorex } from "../hooks/useQorex";
import { fmtCountdown, fmtDateTime, shortAddr, toQor1 } from "../lib/format";
import { preferredConnector } from "../wagmi";
import { CanaryMark } from "./CanaryArt";
import { Button } from "./ui";

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <DeadBanners />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <Outlet />
      </main>
      <Footer />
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
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]); // close the phone menu after navigating
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-1.5 text-sm transition ${isActive ? "bg-white/10 text-fg shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]" : "text-muted hover:bg-white/5 hover:text-fg"}`;
  const chips = (
    <>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs text-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden />
        QoreChain Testnet
      </span>
      <WindowChip />
      <QorexChip />
    </>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-bg/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center gap-x-6 gap-y-3 px-4 py-3 md:flex-wrap">
        <NavLink to="/" className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-fg">
          <CanaryMark className="h-8 w-8" />
          <span>
            Canary<span className="text-canary">.</span>
          </span>
        </NavLink>
        {/* tablet and up: inline nav + chips */}
        <nav aria-label="Main" className="hidden flex-wrap gap-1 md:flex">
          {nav.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === "/"} className={linkCls}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <div className="hidden flex-wrap items-center gap-2 md:flex">{chips}</div>
          <WalletButton />
          {/* phones: menu button */}
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-fg md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((o) => !o)}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
              {open ? (
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>
      {open && (
        <div id="mobile-menu" className="border-t border-line/80 px-4 pt-2 pb-4 md:hidden">
          <nav aria-label="Main" className="grid gap-1">
            {nav.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `${linkCls({ isActive })} py-2.5 text-base`}>
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-3 flex flex-wrap items-center gap-2">{chips}</div>
        </div>
      )}
    </header>
  );
}

function WalletButton() {
  const { address, chainId, isConnected, connector: current } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  if (!isConnected) {
    const c = preferredConnector(connectors);
    return (
      <Button className="py-1.5 text-sm whitespace-nowrap" disabled={!c || isPending} onClick={() => c && connect({ connector: c })}>
        {c ? (
          <>
            Connect<span className="hidden sm:inline"> wallet</span>
          </>
        ) : (
          "No EVM wallet"
        )}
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
  // Connected through generic window.ethereum while MetaMask announced itself (EIP-6963): offer to rebind to MetaMask,
  // so another extension (QoreX) taking window.ethereum can't swap the wallet underneath the app.
  const preferred = preferredConnector(connectors);
  if (current?.id === "injected" && preferred && preferred.id !== "injected") {
    return (
      <Button
        variant="secondary"
        className="py-1.5 text-xs whitespace-nowrap"
        onClick={() => {
          disconnect();
          connect({ connector: preferred });
        }}
      >
        Use {preferred.name}
      </Button>
    );
  }
  return (
    <button
      className="rounded-full border border-line px-3 py-1 font-mono text-xs hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-white"
      title="Disconnect"
      aria-label={`${current?.name ?? "EVM"} account ${address}. Click to disconnect.`}
      onClick={() => disconnect()}
    >
      <span className="font-sans">{current && current.id !== "injected" ? current.name : "EVM"}</span> {shortAddr(address!)}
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

function Footer() {
  const links: [string, string][] = [
    ["Demo video", config.videoUrl],
    ["Source on GitHub", config.repoUrl],
    ["Project page", "https://build.qorechain.io/p/canary-2"],
    ["Audit report", `${config.repoUrl}/blob/HEAD/docs/AUDIT.md`],
    ["Threat model", `${config.repoUrl}/blob/HEAD/docs/THREAT_MODEL.md`],
  ];
  return (
    <footer className="mt-16 border-t border-line/80 bg-black/20">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5 text-lg font-bold">
            <CanaryMark className="h-7 w-7" />
            <span>
              Canary<span className="text-canary">.</span>
            </span>
          </div>
          <p className="mt-3 max-w-sm text-sm text-muted">
            A Q-Day tripwire with post-quantum payouts. Built for QoreChain's Build Before Q-Day hackathon. Testnet demonstration: not insurance, no real funds.
          </p>
        </div>
        <nav aria-label="App" className="grid content-start gap-2 text-sm">
          {nav.map(([to, label]) => (
            <NavLink key={to} to={to} className="text-muted hover:text-fg">
              {label}
            </NavLink>
          ))}
          <NavLink to="/admin" className="text-muted hover:text-fg">
            Admin
          </NavLink>
        </nav>
        <nav aria-label="Project" className="grid content-start gap-2 text-sm">
          {links.filter(([, href]) => href).map(([label, href]) => (
            <a key={label} href={href} target="_blank" rel="noreferrer" className="text-muted hover:text-fg">
              {label} ↗
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
