/**
 * pnpm --filter scripts e2e    (plan 08 M4: the demo story end to end on testnet, every step checked)
 *  1. The REAL canary can't be killed (random key → InvalidBreakSignature, simulated).
 *  2. buyer1 buys 2 QOR of cover on the TEST pool.
 *  3. reporter kills the TEST canary with the team-held key (reportBreak).
 *  4. buyer1 claims with an ML-DSA-87 signature (Track B), checked on-chain by pqcVerify; payout lands.
 *  5. Replaying the same signed claim reverts (simulated: no gas).
 *  6. Anyone pays the reporter's bounty (claimBounty).
 * Opens scoped windows for buyer1 / reporter if they have none. Kills the test canary: rerun needs a fresh
 * test registry + pool (plan M7).
 */
import { BaseError, ContractFunctionRevertedError, getAddress, parseEther, parseEventLogs, type Address, type Hex } from "viem";
import type { AccountName } from "./config.js";
import { signBreakDigest } from "./lib/break-sig.js";
import { readDeployment } from "./lib/deployments.js";
import { requireEnv } from "./lib/env.js";
import { publicClient } from "./lib/evm.js";
import { authorised, poolAbi, registryAbi, sendTx } from "./lib/pool.js";
import { loadAccount, openWindow, windowStatus } from "./lib/qore.js";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { bytesToHex } from "viem";
import { privateKeyToAddress } from "viem/accounts";

const d = readDeployment();
const pool = d.pools["1"]!;
const pAbi = poolAbi();
const rAbi = registryAbi();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let ok = true;
const step = (n: number, label: string, pass: boolean, detail = "") => {
  ok &&= pass;
  console.log(`[${n}] ${pass ? "PASS" : "FAIL"}  ${label}${detail ? `\n      ${detail}` : ""}`);
};
const revertName = (e: unknown) => {
  const r = e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : null;
  return r instanceof ContractFunctionRevertedError ? r.data?.errorName : (e as Error).message.split("\n")[0];
};

async function ensureWindow(name: AccountName) {
  const a = await loadAccount(name);
  const w = await windowStatus(a.cosmos);
  const targets = [d.registry, ...Object.values(d.pools)].map((x) => x.toLowerCase());
  const scoped = w.found && w.live && targets.every((t) => w.allowedTargets.some((x) => x.toLowerCase() === t)) && w.remainingTxs >= 3n;
  if (scoped) return console.log(`    ${name}: window live, ${w.remainingTxs} txs left`);
  const r = await openWindow(a, { blocks: 17280, maxTxs: 50, maxValueUqor: 10_000_000n, allowedTargets: [d.registry, ...Object.values(d.pools)] });
  console.log(`    ${name}: scoped window opened, tx ${r.transactionHash} height ${r.height}`);
  await sleep(10_000);
}

console.log(`E2E on ${d.network}: registry ${d.registry}, test pool ${pool}  (${new Date().toISOString()})`);
const buyer = getAddress((await loadAccount("buyer1")).evm);
const reporter = getAddress((await loadAccount("reporter")).evm);

// 1 — the real canary can't be killed
{
  const key = bytesToHex(secp256k1.utils.randomSecretKey()) as Hex;
  const digest = (await publicClient.readContract({ address: d.registry, abi: rAbi, functionName: "breakDigest", args: [0n, reporter] })) as Hex;
  const { v, r, s } = await signBreakDigest(digest, key, privateKeyToAddress(key));
  let name: string | undefined;
  try {
    await publicClient.simulateContract({ address: d.registry, abi: rAbi, functionName: "reportBreak", args: [0n, reporter, v, r, s], account: reporter });
  } catch (e) {
    name = revertName(e);
  }
  step(1, "real canary #0 refuses a forged break proof", name === "InvalidBreakSignature", `revert: ${name ?? "none (call would succeed!)"}`);
}

const [dead0] = (await publicClient.readContract({ address: d.registry, abi: rAbi, functionName: "isDead", args: [1n] })) as [boolean, bigint];
if (dead0) throw new Error("The test canary is already dead. Redeploy a fresh test registry + pool first (plan M7).");

console.log("    windows:");
await ensureWindow("buyer1");
await ensureWindow("reporter");

// 2 — buy cover
const cover = parseEther("2");
const duration = 3600n;
const premium = (await publicClient.readContract({ address: pool, abi: pAbi, functionName: "quotePremium", args: [cover, duration] })) as bigint;
const buy = await sendTx("buyer1", pool, pAbi, "buyCover", [buyer, cover, duration, `0x${"00".repeat(32)}`], premium);
const bought = parseEventLogs({ abi: pAbi, logs: buy.receipt.logs, eventName: "CoverBought" })[0]?.args as unknown as { policyId: bigint };
step(2, `buyer1 bought 2 QOR cover for 1 h (premium ${premium} wei)`, buy.receipt.status === "success", `tx ${buy.hash} block ${buy.receipt.blockNumber} policy #${bought.policyId}`);

// 3 — kill the test canary
{
  const digest = (await publicClient.readContract({ address: d.registry, abi: rAbi, functionName: "breakDigest", args: [1n, reporter] })) as Hex;
  const key = requireEnv("TEST_CANARY_PRIVATE_KEY") as Hex;
  const canary = (await publicClient.readContract({ address: d.registry, abi: rAbi, functionName: "getCanary", args: [1n] })) as { addr: Address };
  const { v, r, s } = await signBreakDigest(digest, key, canary.addr);
  const kill = await sendTx("reporter", d.registry, rAbi, "reportBreak", [1n, reporter, v, r, s]);
  const [dead, deadAt] = (await publicClient.readContract({ address: pool, abi: pAbi, functionName: "isDead" })) as [boolean, bigint];
  step(3, "test canary #1 killed with the team-held key; pool sees it dead", dead, `tx ${kill.hash} block ${kill.receipt.blockNumber} deadAt ${deadAt}`);
}

// 4 — PQ-signed claim
let claimDeadline = 0n;
let claimSig: Hex = "0x";
{
  const before = await publicClient.getBalance({ address: buyer });
  const c = await authorised({
    pool,
    signer: "buyer1",
    submitter: "buyer1",
    action: "CLAIM_PAYOUT",
    owner: buyer,
    params: { types: [{ type: "uint256" }, { type: "address" }], values: [bought.policyId, buyer] },
    functionName: "claimPayout",
    args: (deadline, sig) => {
      claimDeadline = deadline;
      claimSig = sig;
      return [bought.policyId, buyer, deadline, sig];
    },
  });
  const ev = parseEventLogs({ abi: pAbi, logs: c.receipt.logs, eventName: "PayoutClaimed" })[0]?.args as unknown as { amount: bigint };
  const after = await publicClient.getBalance({ address: buyer });
  step(
    4,
    "buyer1 claimed with an ML-DSA-87 signature (pqcVerify on-chain)",
    ev?.amount === cover && after > before,
    `tx ${c.hash} block ${c.receipt.blockNumber} gas ${c.receipt.gasUsed} paid ${ev?.amount} wei; digest ${c.digest} nonce ${c.nonce}; sig ${(c.sig.length - 2) / 2} bytes`,
  );
}

// 5 — replay the same signed claim
{
  let name: string | undefined;
  try {
    await publicClient.simulateContract({ address: pool, abi: pAbi, functionName: "claimPayout", args: [bought.policyId, buyer, claimDeadline, claimSig], account: reporter });
  } catch (e) {
    name = revertName(e);
  }
  step(5, "replaying the same signed claim reverts", name === "AlreadyPaid" || name === "PQBadSignature", `revert: ${name ?? "none (replay would succeed!)"}`);
}

// 6 — bounty
{
  const before = await publicClient.getBalance({ address: reporter });
  const b = await sendTx("reporter", pool, pAbi, "claimBounty", []);
  const ev = parseEventLogs({ abi: pAbi, logs: b.receipt.logs, eventName: "BountyPaid" })[0]?.args as unknown as { reporter: Address; amount: bigint };
  step(6, "reporter's bounty paid", ev?.reporter === reporter && ev.amount > 0n, `tx ${b.hash} block ${b.receipt.blockNumber} bounty ${ev?.amount} wei (reporter balance before ${before})`);
}

console.log(ok ? "E2E: ALL PASS" : "E2E: FAILED");
process.exit(ok ? 0 : 1);
