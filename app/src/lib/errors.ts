/**
 * Error mapping (plan 06 §PQ signing step 6, AGENT_BRIEF §6): every message tells the user what to do next.
 * Window refusals: classifyEvmWindowRejection (@qorechain/sdk) plus the out-of-scope text found in SPIKE S2
 * (the SDK classifies an out-of-scope refusal as "exhausted", so that text is matched first).
 */
import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";

type WindowRejection = "no-window" | "exhausted" | "invalid" | "no-pqc-key" | undefined;
/** @qorechain/sdk classifyEvmWindowRejection once the SDK has loaded (preloadErrorClassifier, right after first paint). */
let classify: ((x: unknown) => WindowRejection) | null = null;
export function preloadErrorClassifier(): Promise<void> {
  return import("@qorechain/sdk").then((m) => {
    classify = m.classifyEvmWindowRejection;
  });
}
/** Until then: the same refusals matched by their text. */
function classifyText(t: string): WindowRejection {
  if (/no (evm )?(authori[sz]ation )?window|window (is )?not (open|found)/i.test(t)) return "no-window";
  if (/window exhausted|window (has )?expired/i.test(t)) return "exhausted";
  if (/no (registered )?pqc key|pqc key (is )?not registered/i.test(t)) return "no-pqc-key";
  return undefined;
}

export interface Failure {
  /** Custom error name decoded from the ABI, if any. */
  errorName?: string;
  args?: readonly unknown[];
  /** Raw text of the failure (all nested messages joined). */
  text: string;
  /** Wallet-reported error code (4001 = user rejected). */
  code?: number;
}

const fmtTime = (unix: bigint | number) =>
  new Date(Number(unix) * 1000).toLocaleString(undefined, { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });
const fmtQor = (wei: unknown) => (typeof wei === "bigint" ? `${(Number(wei) / 1e18).toLocaleString("en-US", { maximumFractionDigits: 6 })} QOR` : "?");

/** Pull the decoded revert, wallet code and full text out of whatever viem / the wallet threw. */
export function toFailure(e: unknown): Failure {
  const parts: string[] = [];
  let errorName: string | undefined;
  let args: readonly unknown[] | undefined;
  let code: number | undefined;
  if (e instanceof BaseError) {
    e.walk((x) => {
      if (x instanceof ContractFunctionRevertedError && x.data?.errorName) {
        errorName = x.data.errorName;
        args = x.data.args;
      }
      if (x instanceof UserRejectedRequestError) code = 4001;
      if (x instanceof Error) parts.push(x.message);
      const c = (x as { code?: unknown }).code;
      if (typeof c === "number" && code === undefined && c === 4001) code = c;
      return false;
    });
  } else if (e instanceof Error) {
    parts.push(e.message);
    const c = (e as { code?: unknown }).code;
    if (typeof c === "number") code = c;
  } else {
    parts.push(String(e));
  }
  return { errorName, args, code, text: parts.join(" | ") };
}

const byName: Record<string, (args: readonly unknown[]) => string> = {
  CanaryIsDead: () => "This canary is dead: new deposits and cover are closed. Policy holders can claim on /policies.",
  CanaryAlive: () => "The canary is still alive, so there is nothing to claim yet.",
  Paused: () => "New cover is paused by the pool admin. Try the other pool, or check back later.",
  BelowMinDeposit: () => "That deposit is below the pool's minimum. Enter a larger amount.",
  BadDuration: () => "That duration is outside the pool's allowed range. Pick a duration between the shown limits.",
  WrongPremium: (a) => `The premium changed to ${fmtQor(a[0])}. Refresh the quote and buy again.`,
  NoCapacity: (a) => `The pool can back only ${fmtQor(a[0])} more cover. Lower the amount.`,
  NotEnoughShares: () => "You don't have that many unlocked shares. Lower the amount (locked shares sit in open requests).",
  RequestClosed: () => "That withdrawal request is already closed. Refresh the page.",
  NotRequestOwner: () => "That request belongs to another account. Connect the account that made it.",
  CooldownActive: (a) => `Withdrawal unlocks at ${fmtTime(a[0] as bigint)}. Try again after that.`,
  InsufficientFreeCapital: (a) =>
    `The pool has only ${fmtQor(a[1])} free (the rest backs active cover); this withdrawal needs ${fmtQor(a[0])}. Wait for policies to expire, or withdraw fewer shares.`,
  NotEligible: () => "This policy isn't eligible: it wasn't active when the canary died, or hasn't expired yet.",
  ClaimWindowClosed: () => "The claim window has closed. Unclaimed cover was released back to LPs.",
  ClaimWindowOpen: () => "The claim window is still open; the pool can be settled only after it closes.",
  AlreadyPaid: () => "This policy has already been paid.",
  AlreadyReleased: () => "This policy has already expired and released its cover.",
  AlreadySettled: () => "This pool is already settled after the claim window.",
  BountyAlreadyPaid: () => "The reporter's bounty has already been paid.",
  RateTooHigh: () => "That rate is above the pool's maximum. Enter a lower rate.",
  TransferFailed: () => "The QOR transfer to the recipient failed. Use a recipient address that can receive QOR.",
  ZeroAmount: () => "Enter an amount above zero.",
  ZeroAddress: () => "Enter a recipient address.",
  UnknownId: () => "That request or policy id doesn't exist. Refresh the page.",
  PQKeyNotRegistered: () =>
    "This account has no registered ML-DSA-87 key. Register one with proof of possession first (see Setup, step 4).",
  PQKeyNotProven: () => "This account's ML-DSA-87 key has no proof of possession. Re-register it with proof (see Setup, step 4).",
  PQWrongAlgorithm: () => "This account's PQC key isn't ML-DSA-87. Register an ML-DSA-87 key (see Setup, step 4).",
  PQBadPubkeyLength: () => "This account's registered PQC key has the wrong length. Re-register an ML-DSA-87 key.",
  PQBadSignature: () =>
    "The ML-DSA signature doesn't match this action. Your nonce may have moved on: start the action again and sign the new digest.",
  PQExpired: () => "The signature's deadline has passed. Start the action again to get a fresh digest.",
  PQPrecompileUnavailable: () => "The chain's PQC precompiles didn't answer. You are probably on the wrong network: switch to QoreChain Testnet (9800).",
};

/** One plain sentence telling the user what happened and what to do next. */
export function describeFailure(f: Failure): string {
  if (f.code === 4001 || /user (rejected|denied)/i.test(f.text)) return "You rejected the request in your wallet. Nothing was sent.";
  if (/does not list .* as an allowed recipient/i.test(f.text)) {
    return "Your EVM window doesn't include Canary's contracts. Open a scoped window that lists them (Setup, step 5), then retry.";
  }
  const w = classify ? classify(f.text) : classifyText(f.text);
  if (w === "no-window") return "Your EVM window is closed. Open a scoped window (Setup, step 5), then retry.";
  if (w === "exhausted") return "Your EVM window has run out of transactions, value or blocks. Open a new scoped window (Setup, step 5), then retry.";
  if (w === "no-pqc-key") return byName.PQKeyNotRegistered!([]);
  if (w === "invalid") return "The chain refused the window parameters. Open the window again with the command on the Setup page.";
  if (f.errorName && byName[f.errorName]) return byName[f.errorName]!(f.args ?? []);
  if (f.errorName) return `The contract refused the call (${f.errorName}). Refresh the page and check the inputs.`;
  if (/insufficient funds/i.test(f.text)) return "Your account doesn't have enough QOR for this amount plus gas. Top it up from deployer or the faucet.";
  if (/chain mismatch|does not match the target chain/i.test(f.text)) return "Your wallet is on another network. Switch to QoreChain Testnet (9800), then retry.";
  if (/fetch|network|timeout|ECONN|Failed to fetch/i.test(f.text)) return "The testnet RPC didn't answer. Check your connection and retry in a few seconds.";
  return `Something went wrong: ${f.text.split(" | ")[0]?.slice(0, 200) ?? "unknown error"}. Refresh the page and retry.`;
}

export const explain = (e: unknown) => describeFailure(toFailure(e));
