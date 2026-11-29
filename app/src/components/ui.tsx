import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { TxState } from "../hooks/useSendTx";
import { addrUrl, shortAddr, shortHash, txUrl } from "../lib/format";

export function Card({ title, children, className = "" }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-2xl border border-line bg-gradient-to-b from-white/[0.035] to-white/[0.01] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] ${className}`}
    >
      {title && <h2 className="mb-5 text-lg font-semibold tracking-tight">{title}</h2>}
      {children}
    </section>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" };
export function Button({ variant = "primary", className = "", ...p }: BtnProps) {
  const styles = {
    primary: "bg-canary text-ink shadow-[0_8px_24px_-10px_rgba(245,197,24,0.6)] hover:bg-[#ffd43a]",
    secondary: "border border-line bg-white/[0.02] text-fg hover:border-white/20 hover:bg-white/5",
    danger: "bg-bad text-white hover:bg-bad/90",
  }[variant];
  return (
    <button
      {...p}
      className={`rounded-xl px-4 py-2 font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${styles} ${className}`}
    />
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={`${label}: ${text.length > 40 ? shortHash(text) : text}`}
      className="rounded border border-line px-2 py-0.5 text-xs text-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-white"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}

export function Addr({ address, full = false }: { address: string; full?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <a className="font-mono text-sm break-all underline decoration-dotted hover:text-canary" href={addrUrl(address)} target="_blank" rel="noreferrer">
        {full ? address : shortAddr(address)}
      </a>
      <CopyButton text={address} />
    </span>
  );
}

export function TxLink({ hash }: { hash: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <a className="font-mono text-sm underline decoration-dotted hover:text-canary" href={txUrl(hash)} target="_blank" rel="noreferrer">
        {shortHash(hash)}
      </a>
      <CopyButton text={hash} />
    </span>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-line/70 bg-gradient-to-b from-white/[0.04] to-transparent p-4">
      <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">{label}</div>
      <div className="mt-1.5 font-mono text-xl text-fg">{value}</div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}

/** Status is never colour-only: every badge carries its text (plan 06 §Look and feel). */
export function Badge({ tone, children }: { tone: "ok" | "bad" | "warn" | "muted" | "canary"; children: ReactNode }) {
  const t = {
    ok: "bg-ok/15 text-ok border-ok/40",
    bad: "bg-bad/15 text-bad border-bad/40",
    warn: "bg-warn/15 text-warn border-warn/40",
    muted: "bg-white/5 text-muted border-line",
    canary: "bg-canary/15 text-canary border-canary/40",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${t}`}>{children}</span>;
}

export function TxStatus({ state }: { state: TxState }) {
  if (state.status === "idle") return null;
  if (state.status === "estimating") return <p className="mt-2 text-sm text-muted" role="status">Checking the transaction…</p>;
  if (state.status === "signing") return <p className="mt-2 text-sm text-muted" role="status">Confirm the transaction in your wallet…</p>;
  if (state.status === "confirming")
    return (
      <p className="mt-2 text-sm text-muted" role="status">
        Waiting for the block… <TxLink hash={state.hash} />
      </p>
    );
  if (state.status === "done")
    return (
      <p className="mt-2 text-sm text-ok" role="status">
        Done. <TxLink hash={state.hash} />
      </p>
    );
  return (
    <p className="mt-2 text-sm text-bad" role="alert">
      {state.message} {state.hash && <TxLink hash={state.hash} />}
    </p>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-lg border border-line bg-black/30 px-3 py-2 font-mono text-fg placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-canary";

/** A copyable command. `display` shows a shortened form (e.g. a long envelope); Copy always copies the full text. */
export function Code({ children, display }: { children: string; display?: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-black/40 p-3">
      <code className="flex-1 font-mono text-sm break-all" title={display ? children : undefined}>
        {display ?? children}
      </code>
      <CopyButton text={children} />
    </div>
  );
}

export function Notice({ tone = "muted", children }: { tone?: "muted" | "warn" | "bad"; children: ReactNode }) {
  const t = { muted: "border-line text-muted", warn: "border-warn/40 text-warn", bad: "border-bad/40 text-bad" }[tone];
  return <div className={`rounded-lg border p-3 text-sm ${t}`}>{children}</div>;
}
