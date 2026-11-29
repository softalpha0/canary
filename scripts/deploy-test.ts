/**
 * pnpm --filter scripts deploy:test-fresh   (plan 08 M7: a fresh TEST canary for the demo video)
 *
 * A dead canary stays dead, so the demo needs a new registry where the test canary is alive again. This deploys:
 *   - a new CanaryRegistry with the same two canaries (#0 real, #1 test; the test key in .env is reused)
 *   - a new CoverPool for canary #1, same parameters as before
 * The REAL canary pool (#0) is NOT redeployed (DECISIONS D-010): it keeps reading the original registry, where the
 * real canary is alive for the same reason as here (nobody can sign for it). deployments/testnet.json then points
 * at the new registry and test pool, and records the retired ones under `previous`.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { encodeDeployData, getAddress, type Address, type Hex } from "viem";
import { REPO_ROOT } from "./lib/env.js";
import { artifact, fees, publicClient, walletFor, windowCostUqor } from "./lib/evm.js";
import { verifyBytecode } from "./lib/bytecode.js";
import { readDeployment, writeDeployment } from "./lib/deployments.js";
import { loadAccount, openWindow, windowStatus } from "./lib/qore.js";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const d = readDeployment();
const deployer = await loadAccount("deployer");
const wallet = walletFor(deployer);
const f = await fees();

const testCanary = JSON.parse(readFileSync(resolve(REPO_ROOT, "deployments", "test-canary.json"), "utf8")) as { address: Address };
const zero = "0x0000000000000000000000000000000000000000";
const real = d.canaries.find((c) => c.id === 0)!;
const canaries = [
  { addr: real.address, isTest: false, deadAt: 0n, reporter: zero, label: real.label, phrase: real.msg, dst: real.dst },
  { addr: getAddress(testCanary.address), isTest: true, deadAt: 0n, reporter: zero, label: "TEST canary (demo key held by the team)", phrase: "", dst: "" },
] as const;
const oldTest = d.poolInfo["1"]!;
const modeArg = process.argv.indexOf("--msg-mode");
const msgMode = modeArg > 0 ? Number(process.argv[modeArg + 1]) : Number(oldTest.config.msgMode ?? 0);
if (msgMode !== 0 && msgMode !== 1) throw new Error("--msg-mode must be 0 (RAW) or 1 (QOREX)");
const cfg = { ...Object.fromEntries(Object.entries(oldTest.config).map(([k, v]) => [k, k === "admin" ? v : k === "msgMode" ? Number(v) : BigInt(v)])), msgMode };
console.log(`test pool msgMode = ${msgMode} (${msgMode === 1 ? "QOREX: QoreX signArbitrary" : "RAW: CLI"})`);

async function deploy(file: string, args: unknown[]) {
  const art = artifact(file);
  const data = encodeDeployData({ abi: art.abi, bytecode: art.bytecode, args });
  let est = 0n;
  for (let i = 1; ; i++) {
    try {
      est = await publicClient.estimateGas({ account: deployer.evm as Address, data });
      break;
    } catch (e) {
      if (i >= 4) throw e;
      console.log(`  estimateGas attempt ${i} failed (${(e as Error).message.split(String.fromCharCode(10))[0]}); retrying`);
      await sleep(5_000 * i);
    }
  }
  const gas = (est * 125n) / 100n;
  const hash = await wallet.deployContract({ abi: art.abi, bytecode: art.bytecode, args, gas, ...f });
  const r = await publicClient.waitForTransactionReceipt({ hash });
  if (r.status !== "success" || !r.contractAddress) throw new Error(`${file} deploy failed: ${hash}`);
  console.log(`${file.padEnd(15)} ${r.contractAddress}  tx ${hash}  block ${r.blockNumber}  gas ${r.gasUsed}/${gas}`);
  return { address: getAddress(r.contractAddress), hash: hash as Hex, block: r.blockNumber };
}

const cur = await windowStatus(deployer.cosmos);
if (cur.found && cur.live && cur.allowedTargets.length === 0 && cur.remainingTxs >= 2n) {
  console.log(`reusing live unscoped window on deployer (${cur.remainingTxs} txs, ${cur.remainingBlocks} blocks left)`);
} else {
  const w = await openWindow(deployer, { blocks: 1200, maxTxs: 3, maxValueUqor: windowCostUqor(12_000_000n, f.maxFeePerGas) });
  console.log(`unscoped deploy window: tx ${w.transactionHash} height ${w.height}`);
  await sleep(10_000);
}

const reg = await deploy("CanaryRegistry", [canaries]);
const pool = await deploy("CoverPool", [{ ...cfg, registry: reg.address, canaryId: 1n }]);
for (const [name, file, c] of [["CanaryRegistry", "CanaryRegistry.sol", reg], ["CoverPool #1", "CoverPool.sol", pool]] as const) {
  const v = await verifyBytecode(c.address, file, file.replace(".sol", ""));
  console.log(`bytecode ${name.padEnd(15)} ${v.match ? "MATCH" : "MISMATCH"}`);
  if (!v.match) throw new Error(`Bytecode mismatch for ${name}`);
}

writeDeployment({
  ...d,
  deployedAt: new Date().toISOString(),
  registry: reg.address,
  registryTx: reg.hash,
  realPoolRegistry: d.realPoolRegistry ?? d.registry,
  pools: { ...d.pools, "1": pool.address },
  poolInfo: { ...d.poolInfo, "1": { ...oldTest, address: pool.address, tx: pool.hash, block: pool.block.toString(), config: { ...oldTest.config, msgMode } } },
  canaries: canaries.map((c, id) => ({ id, address: c.addr, isTest: c.isTest, label: c.label, msg: c.phrase, dst: c.dst })),
  previous: [
    ...(d.previous ?? []),
    { retiredAt: new Date().toISOString(), reason: "test canary killed in the E2E run", registry: d.registry, testPool: oldTest.address },
  ],
});
console.log("→ deployments/testnet.json updated (old registry + test pool kept under `previous`)");
