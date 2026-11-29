/**
 * Every ML-DSA-authorised action goes through here (plan 06 §The PQ signing component):
 *  1. read nonces(owner); deadline = now + 10 min
 *  2. digest from the contract's actionDigest view; the JS builder must agree (lib/digest.ts)
 *  3. ML-DSA-87 signature, per the pool's msgMode (read from the contract):
 *     - QOREX (1): "Sign with QoreX" (signArbitrary on the digest as 0x-hex; proven in SPIKES S3 Track A, D-015)
 *     - either mode: the Canary CLI, `pnpm pq:sign … [--mode qorex]`, pasted back (Track B)
 *  4. pre-check with an eth_call to pqcVerify (message per msgMode) against the owner's key (no window, no gas)
 *  5. send through the EVM wallet with gas = estimate × 1.25; errors mapped to next steps
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { encodeAbiParameters, keccak256, type Address, type Hex } from "viem";
import { config } from "../config";
import { coverPoolAbi } from "../generated/abis";
import { useNow } from "../hooks/useChain";
import { useQorex } from "../hooks/useQorex";
import { useSendTx, type TxRequest } from "../hooks/useSendTx";
import { publicClient, pqcVerifyCall, readKeyStatus } from "../lib/chain";
import { ACTIONS, actionDigest, type ActionName } from "../lib/digest";
import { explain } from "../lib/errors";
import { fmtCountdown, shortAddr, toEvm } from "../lib/format";
import { MODE_QOREX, pqMessage } from "../lib/pqmessage";
import { signDigestWithQorex } from "../lib/qorex";
import { parseSignature } from "../lib/sig";
import { Button, Code, TxStatus } from "./ui";

export interface PQParams {
  types: readonly { type: string }[];
  values: readonly unknown[];
}

interface Props {
  pool: Address;
  action: ActionName;
  /** Whose registered ML-DSA key must sign (the shares' / policy's owner, or the pool admin). */
  owner: Address;
  params: PQParams;
  /** Builds the contract call once the deadline and signature are known. */
  build: (deadline: bigint, sig: Hex) => TxRequest;
  label: string;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "danger";
  onDone?: () => void;
}

interface Prepared {
  /** Snapshot of the call builder taken with the signed params, so a later re-render can't change what is sent. */
  build: Props["build"];
  digest: Hex;
  deadline: bigint;
  nonce: bigint;
  pubkey: Hex;
  /** The pool's PQAuth message mode (0 RAW, 1 QOREX). */
  mode: number;
}

interface OpenDialog {
  prep: Prepared;
  owner: Address;
  action: ActionName;
  onDone?: () => void;
}

/**
 * The signing dialog lives at the app root, not inside the button: a successful action often removes the button
 * that started it (a request becomes Closed, a policy becomes Paid), and the dialog must stay to show "Done".
 */
const SignDialogContext = createContext<((d: OpenDialog) => void) | null>(null);

export function SignDialogProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  return (
    <SignDialogContext.Provider value={setDialog}>
      {children}
      {dialog && (
        <SignModal
          key={dialog.prep.digest}
          prep={dialog.prep}
          owner={dialog.owner}
          action={dialog.action}
          onClose={(done) => {
            setDialog(null);
            if (done) dialog.onDone?.();
          }}
        />
      )}
    </SignDialogContext.Provider>
  );
}

export function PQAuthorizeButton({ pool, action, owner, params, build, label, disabled, variant = "primary", onDone }: Props) {
  const ctx = useContext(SignDialogContext);
  if (!ctx) throw new Error("PQAuthorizeButton needs <SignDialogProvider> above it");
  const openDialog = ctx;
  const [prepError, setPrepError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);

  async function start() {
    setPreparing(true);
    setPrepError(null);
    try {
      const key = await readKeyStatus(owner);
      if (!key.usable) {
        throw new Error(
          "This account has no registered, proven ML-DSA-87 key, so it can't authorise anything. Register one with proof of possession first (see Setup, step 4).",
        );
      }
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 600);
      const ph = keccak256(encodeAbiParameters(params.types as never, params.values as never));
      const [digest, nonce, mode] = await Promise.all([
        publicClient.readContract({ address: pool, abi: coverPoolAbi, functionName: "actionDigest", args: [ACTIONS[action], owner, deadline, ph] }),
        publicClient.readContract({ address: pool, abi: coverPoolAbi, functionName: "nonces", args: [owner] }),
        publicClient.readContract({ address: pool, abi: coverPoolAbi, functionName: "msgMode" }),
      ]);
      const js = actionDigest({ chainId: BigInt(config.evmChainId), verifyingContract: pool, action: ACTIONS[action], owner, nonce, deadline, paramsHash: ph });
      if (js !== digest) throw new Error(`Digest mismatch (contract ${digest}, app ${js}). Don't sign: reload the page and report this.`);
      openDialog({ prep: { build, digest, deadline, nonce, pubkey: key.pubkey, mode: Number(mode) }, owner, action, onDone });
    } catch (e) {
      setPrepError(e instanceof Error && e.message.includes("ML-DSA-87") ? e.message : explain(e));
    } finally {
      setPreparing(false);
    }
  }

  return (
    <>
      <Button variant={variant} disabled={disabled || preparing} onClick={() => void start()}>
        {preparing ? "Preparing…" : label}
      </Button>
      {prepError && (
        <p className="mt-2 text-sm text-bad" role="alert">
          {prepError}
        </p>
      )}
    </>
  );
}

function SignModal({
  prep,
  owner,
  action,
  onClose,
}: {
  prep: Prepared;
  owner: Address;
  action: ActionName;
  onClose: (done: boolean) => void;
}) {
  const [text, setText] = useState("");
  const [check, setCheck] = useState<{ ok: boolean; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const { send, state } = useSendTx();
  const now = useNow();
  const left = prep.deadline - now;
  const ref = useRef<HTMLTextAreaElement>(null);
  const parsed = parseSignature(text);
  const qorexMode = prep.mode === MODE_QOREX;
  const command = `pnpm pq:sign --owner ${owner} --digest ${prep.digest}${qorexMode ? " --mode qorex" : ""}`;
  const q = useQorex();
  const qorexOwner = q.qor1 ? toEvm(q.qor1) : undefined;
  const qorexCanSign = qorexMode && !!qorexOwner && qorexOwner.toLowerCase() === owner.toLowerCase() && q.signArbitrary;
  const [qxBusy, setQxBusy] = useState(false);

  useEffect(() => ref.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose(state.status === "done");
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose, state.status]);

  async function signWithQorex() {
    setQxBusy(true);
    setCheck(null);
    try {
      const sig = await signDigestWithQorex(config.cosmosChainId, q.qor1!, prep.digest);
      setText(sig);
      await verifyAndSend(sig);
    } catch (e) {
      setCheck({ ok: false, msg: e instanceof Error && /QoreX/.test(e.message) ? e.message : `QoreX didn't sign: ${explain(e)}` });
    } finally {
      setQxBusy(false);
    }
  }

  async function verifyAndSend(sigHex?: Hex) {
    const sig = sigHex ?? (parsed.ok ? parsed.hex : undefined);
    if (!sig) return;
    setBusy(true);
    setCheck(null);
    try {
      const valid = await pqcVerifyCall(prep.pubkey, sig, pqMessage(prep.digest, prep.mode));
      if (!valid) {
        setCheck({ ok: false, msg: "Signature does not match the key registered for this account. Check --owner and --digest, then sign again." });
        return;
      }
      setCheck({ ok: true, msg: "pqcVerify: signature valid for the registered ML-DSA-87 key." });
      await send(prep.build(prep.deadline, sig));
    } catch (e) {
      setCheck({ ok: false, msg: explain(e) });
    } finally {
      setBusy(false);
    }
  }

  const done = state.status === "done";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby="pq-title">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-line bg-panel p-6">
        <h2 id="pq-title" className="text-xl font-semibold">
          Authorise with ML-DSA-87
        </h2>
        <p className="mt-1 text-sm text-muted">
          <span className="font-mono">{action}</span> needs the owner's post-quantum signature, checked on-chain by <span className="font-mono">pqcVerify</span>.
          Your ECDSA wallet only pays the gas.
        </p>

        {qorexMode && (
          <div className="mt-4 rounded-xl border border-canary/30 bg-canary/[0.06] p-4">
            <div className="font-semibold">Sign with QoreX</div>
            <p className="mt-1 text-sm text-muted">
              This pool verifies QoreX signatures. QoreX signs the digest with your ML-DSA-87 key, then the contract checks it with pqcVerify.
            </p>
            <div className="mt-3">
              {!q.installed ? (
                <p className="text-sm text-muted">QoreX extension not found in this browser. Use the Canary CLI below.</p>
              ) : !q.qor1 ? (
                <Button variant="secondary" disabled={q.connecting} onClick={() => void q.connect()}>
                  {q.connecting ? "Connecting…" : "Connect QoreX"}
                </Button>
              ) : qorexCanSign ? (
                <Button disabled={qxBusy || busy || left <= 0n || done} onClick={() => void signWithQorex()}>
                  {qxBusy ? "Approve in QoreX…" : "Sign with QoreX and send"}
                </Button>
              ) : (
                <p className="text-sm text-warn">
                  QoreX is on {shortAddr(qorexOwner ?? "")}, but this action must be signed by {shortAddr(owner)}. Switch QoreX to that account, or use the CLI.
                </p>
              )}
            </div>
          </div>
        )}

        <ol className="mt-4 space-y-4 text-sm">
          <li>
            <div className="mb-2 font-semibold">{qorexMode ? "Or 1" : "1"}. Sign with the Canary CLI (in the repo, with the owner's key in .env)</div>
            <Code>{command}</Code>
            <p className="mt-1 text-xs text-muted">
              Digest uses nonce {prep.nonce.toString()}. It expires in <span className="font-mono">{fmtCountdown(left)}</span>.
            </p>
          </li>
          <li>
            <label htmlFor="pq-sig" className="mb-2 block font-semibold">
              2. Paste the signature it printed
            </label>
            <textarea
              id="pq-sig"
              ref={ref}
              rows={4}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setCheck(null);
              }}
              placeholder="0x… (4,627 bytes)"
              className="w-full rounded-lg border border-line bg-black/30 p-3 font-mono text-xs break-all text-fg focus-visible:outline-2 focus-visible:outline-canary"
              aria-describedby="pq-sig-help"
            />
            <p id="pq-sig-help" className={`mt-1 text-xs ${text && !parsed.ok ? "text-bad" : "text-muted"}`}>
              {text ? (parsed.ok ? "4,627 bytes: length OK." : parsed.reason) : "The signature is checked with pqcVerify before anything is sent."}
            </p>
          </li>
        </ol>

        {check && (
          <p className={`mt-3 text-sm ${check.ok ? "text-ok" : "text-bad"}`} role={check.ok ? "status" : "alert"}>
            {check.ok ? "✓ " : "✗ "}
            {check.msg}
          </p>
        )}
        <TxStatus state={state} />

        <div className="mt-6 flex flex-wrap gap-3">
          {!done && (
            <Button disabled={!parsed.ok || busy || qxBusy || left <= 0n} onClick={() => void verifyAndSend()}>
              {busy ? "Working…" : left <= 0n ? "Deadline passed: close and start again" : "3. Verify and send"}
            </Button>
          )}
          <Button variant="secondary" disabled={busy} onClick={() => onClose(done)}>
            {done ? "Close" : "Cancel"}
          </Button>
        </div>
      </div>
    </div>
  );
}
