/**
 * QoreSeal sealed policy notes (plan P1; ML-KEM-1024, FIPS 203) — the key side, demo accounts only.
 *   pnpm seal:register --account buyer1     publish the account's ML-KEM-1024 key in the chain's KEM registry
 *   pnpm seal:status   --account buyer1     what the registry holds for the account
 *   pnpm seal:open     --account buyer1 --envelope qoreseal:…   decrypt a note sealed to the account
 * Keys come from the account mnemonic in .env (@qorechain/qoreseal deriveSealKeys), never printed. Registration is a
 * hybrid-signed native-lane tx (@qorechain/sdk msg.pqc.registerKemKey). The browser seals notes to the registered
 * public key (app/src/lib/seal.ts); only keccak256(envelope) goes on-chain as the policy's noteHash.
 */
import { parseArgs } from "node:util";
import { deriveSealKeys, envelopeFromText, open } from "@qorechain/qoreseal";
import { KEM_ALGORITHM_ML_KEM_1024, fetchKemKey, msg } from "@qorechain/sdk";
import { bytesToHex, keccak256 } from "viem";
import { ACCOUNT_NAMES, config, mnemonicVar, type AccountName } from "./config.js";
import { requireEnv } from "./lib/env.js";
import { loadAccount, sendNative } from "./lib/qore.js";

/** Shared with app/src/lib/seal.ts: notes are sealed for this purpose, in ML-KEM-only mode. */
export const NOTE_PURPOSE = "canary-policy-note";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { account: { type: "string", default: "buyer1" }, envelope: { type: "string" } },
});
const name = values.account as AccountName;
if (!ACCOUNT_NAMES.includes(name)) throw new Error(`--account must be one of ${ACCOUNT_NAMES.join(", ")}`);

const account = await loadAccount(name);
const keys = deriveSealKeys({ mnemonic: requireEnv(mnemonicVar(name)) });
const onchain = () => fetchKemKey({ rest: config.rest, address: account.cosmos });

async function status() {
  const r = await onchain();
  const same = r.found && r.key && bytesToHex(r.key.publicKey) === bytesToHex(keys.mlkemPublicKey);
  console.log(
    r.found && r.key
      ? `${name} ${account.cosmos}: KEM key registered (${r.key.algorithmName}, ${r.key.publicKey.length} bytes, height ${r.key.registeredHeight})${same ? ", matches the key derived from .env" : ", DIFFERS from the key derived from .env"}`
      : `${name} ${account.cosmos}: no KEM key registered`,
  );
}

async function register() {
  const r = await onchain();
  if (r.found && r.key && bytesToHex(r.key.publicKey) === bytesToHex(keys.mlkemPublicKey)) {
    console.log(`${name}: already registered (height ${r.key.registeredHeight}); nothing to do`);
    return;
  }
  const m = msg.pqc.registerKemKey({ sender: account.cosmos, algorithmId: KEM_ALGORITHM_ML_KEM_1024, publicKey: keys.mlkemPublicKey });
  const res = await sendNative(account, [m], { gas: 600_000n });
  console.log(`${name} ${account.cosmos}: MsgRegisterKEMKey (ML-KEM-1024, ${keys.mlkemPublicKey.length} bytes) tx ${res.transactionHash} height ${res.height}`);
  await new Promise((r2) => setTimeout(r2, 3000));
  await status();
}

function openNote() {
  if (!values.envelope) throw new Error("Pass --envelope qoreseal:… (copy it from My cover in the app)");
  const env = envelopeFromText(values.envelope.trim());
  const plain = open({ chainId: config.cosmosChainId, purpose: NOTE_PURPOSE, envelope: env, keys });
  console.error(`noteHash ${keccak256(env)} (compare with the policy's noteHash on-chain)`);
  console.log(new TextDecoder().decode(plain));
}

const cmds: Record<string, () => unknown> = { register, status, open: openNote };
const run = cmds[positionals[0] ?? ""];
if (!run) {
  console.error("Usage: pnpm seal:<register|status|open> --account <name> [--envelope qoreseal:…]");
  process.exit(1);
}
try {
  await run();
} catch (e) {
  console.error(`Error: ${(e as Error).message}`);
  process.exit(1);
}
