/**
 * pnpm --filter scripts seed [--skip-deposits]
 * Seeds the pools from lp1 (plan 08 M2): 20 QOR into the test pool, 10 QOR into the real pool. Then proves a real
 * ML-DSA-authorised call on testnet: lp1 signs REQUEST_WITHDRAW (Track B, raw digest from actionDigest), then
 * CANCEL_WITHDRAW, so the shares end up unlocked again.
 * Needs a scoped window on lp1 listing Canary's contracts: pnpm window open-scoped --account lp1
 */
import { parseEther, parseEventLogs, type Address } from "viem";
import { readDeployment } from "./lib/deployments.js";
import { publicClient } from "./lib/evm.js";
import { authorised, poolAbi, sendTx } from "./lib/pool.js";
import { loadAccount } from "./lib/qore.js";

const d = readDeployment();
const lp1 = (await loadAccount("lp1")).evm as Address;
const abi = poolAbi();
const testPool = d.pools["1"]!;
const realPool = d.pools["0"]!;

if (!process.argv.includes("--skip-deposits")) {
  for (const [pool, label, qor] of [[testPool, "test pool", "20"], [realPool, "real pool", "10"]] as const) {
    const r = await sendTx("lp1", pool, abi, "deposit", [lp1], parseEther(qor));
    const ev = parseEventLogs({ abi, logs: r.receipt.logs, eventName: "Deposited" })[0];
    console.log(`deposit ${qor} QOR → ${label} ${pool}: tx ${r.hash} block ${r.receipt.blockNumber} gas ${r.receipt.gasUsed}/${r.gas} shares ${String((ev?.args as unknown as { shares?: bigint } | undefined)?.shares)}`);
  }
}

// One real PQ-authorised round trip on the test pool: request a withdrawal of 1/20 of lp1's shares, then cancel it.
const shares = ((await publicClient.readContract({ address: testPool, abi, functionName: "sharesOf", args: [lp1] })) as bigint) / 20n;
const req = await authorised({
  pool: testPool,
  signer: "lp1",
  submitter: "lp1",
  action: "REQUEST_WITHDRAW",
  owner: lp1,
  params: { types: [{ type: "uint256" }], values: [shares] },
  functionName: "requestWithdraw",
  args: (deadline, sig) => [lp1, shares, deadline, sig],
});
const reqEv = parseEventLogs({ abi, logs: req.receipt.logs, eventName: "WithdrawRequested" })[0];
const requestId = (reqEv?.args as unknown as { requestId: bigint }).requestId;
console.log(
  `PQ-signed requestWithdraw (${shares} shares, nonce ${req.nonce}): tx ${req.hash} block ${req.receipt.blockNumber} gas ${req.receipt.gasUsed}/${req.gas} requestId ${requestId} digest ${req.digest} sig ${(req.sig.length - 2) / 2} bytes`,
);
const cancel = await authorised({
  pool: testPool,
  signer: "lp1",
  submitter: "lp1",
  action: "CANCEL_WITHDRAW",
  owner: lp1,
  params: { types: [{ type: "uint256" }], values: [requestId] },
  functionName: "cancelWithdraw",
  args: (deadline, sig) => [lp1, requestId, deadline, sig],
});
console.log(`PQ-signed cancelWithdraw (request ${requestId}, nonce ${cancel.nonce}): tx ${cancel.hash} block ${cancel.receipt.blockNumber} gas ${cancel.receipt.gasUsed}/${cancel.gas}`);
