import { explorerAddressUrl, explorerTxUrl, qoreAddresses } from "@qorechain/sdk";
import { formatEther, parseEther } from "viem";
import { config } from "../config";

export const fmtQor = (wei: bigint | undefined, digits = 4) =>
  wei === undefined ? "…" : `${Number(formatEther(wei)).toLocaleString("en-US", { maximumFractionDigits: digits })} QOR`;

/** Parse a user-typed QOR amount; undefined when it isn't a positive number. */
export function parseQor(s: string): bigint | undefined {
  const t = s.trim();
  if (!/^\d+(\.\d{1,18})?$/.test(t)) return undefined;
  try {
    const v = parseEther(t);
    return v > 0n ? v : undefined;
  } catch {
    return undefined;
  }
}

export const shortAddr = (a: string) => (a.length > 14 ? `${a.slice(0, 8)}…${a.slice(-6)}` : a);
export const shortHash = (h: string) => (h.length > 18 ? `${h.slice(0, 10)}…${h.slice(-8)}` : h);

export const toQor1 = (evm: string) => qoreAddresses({ evm }).cosmos;
export const toEvm = (qor1: string) => qoreAddresses({ cosmos: qor1 }).evm as `0x${string}`;

export const txUrl = (hash: string) => explorerTxUrl({ explorerUrl: config.explorer }, hash);
export const addrUrl = (addr: string) => explorerAddressUrl({ explorerUrl: config.explorer }, addr);

export const fmtDateTime = (unix: bigint | number) =>
  new Date(Number(unix) * 1000).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

/** "2d 03:04:05" / "03:04:05" for a number of seconds (never negative). */
export function fmtCountdown(seconds: bigint | number): string {
  let s = Math.max(0, Math.floor(Number(seconds)));
  const d = Math.floor(s / 86_400);
  s -= d * 86_400;
  const hh = String(Math.floor(s / 3600)).padStart(2, "0");
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${d > 0 ? `${d}d ` : ""}${hh}:${mm}:${ss}`;
}

/** "1 day", "3 days 2 h", "90 s" */
export function fmtDuration(seconds: bigint | number): string {
  const s = Number(seconds);
  if (s < 120) return `${s} s`;
  if (s < 7200) return `${Math.round(s / 60)} min`;
  if (s < 172_800) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86_400)} days`;
}

export const fmtBps = (bps: bigint | number) => `${(Number(bps) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
