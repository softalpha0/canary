/**
 * Local UI rig (dev only, never testnet): deploys Canary to a local anvil chain with the PQC precompiles mocked,
 * so the web app can be clicked through end to end without spending testnet QOR or window slots.
 *
 *   anvil --chain-id 9800                     (another terminal)
 *   pnpm --filter scripts dev:local-chain     → deployments/local.json + app/.env.localchain
 *   pnpm --filter app dev:local               → app against http://127.0.0.1:8545
 *
 * Mocks (contracts/test/mocks/MockPQC.sol) are etched at 0x…0a01 / 0x…0a02. The mock pqcVerify accepts a
 * 4,627-byte signature whose first 32 bytes are keccak256(pubkey ‖ message) — NOT ML-DSA. Accounts are
 * throwaway keys derived from public labels (not secrets), funded with anvil_setBalance. The local test canary key is printed on purpose: it only exists here.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  concat,
  createPublicClient,
  createTestClient,
  createWalletClient,
  defineChain,
  encodeAbiParameters,
  getAddress,
  http,
  keccak256,
  pad,
  parseEther,
  toHex,
  type Abi,
  type Address,
  type Hex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount, sign } from "viem/accounts";
import { REPO_ROOT } from "../lib/env.js";

const RPC = process.env.LOCAL_RPC ?? "http://127.0.0.1:8545";
const chain = defineChain({ id: 9800, name: "local", nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const pub = createPublicClient({ chain, transport: http() });
const test = createTestClient({ chain, mode: "anvil", transport: http() });
// Local-only throwaway keys (keccak of a label): public, worthless, funded below with anvil_setBalance.
const LOCAL_KEYS = ["canary-local-admin", "canary-local-lp", "canary-local-buyer"].map((l) => keccak256(toHex(l)));
const [admin, lp, buyer] = LOCAL_KEYS.map((k) => privateKeyToAccount(k));
for (const a of [admin, lp, buyer]) await test.setBalance({ address: a!.address, value: parseEther("10000") });
const art = (file: string, name: string) => {
  const j = JSON.parse(readFileSync(resolve(REPO_ROOT, "contracts/out", file, `${name}.json`), "utf8"));
  return { abi: j.abi as Abi, bytecode: j.bytecode.object as Hex, deployed: j.deployedBytecode.object as Hex };
};
const wallet = (a: typeof admin) => createWalletClient({ chain, transport: http(), account: a });

async function send(from: typeof admin, to: Address, abi: Abi, functionName: string, args: unknown[], value = 0n) {
  const hash = await wallet(from).writeContract({ address: to, abi, functionName, args, value } as never);
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`${functionName} reverted`);
  return hash;
}

// ---- mocks at the precompile addresses
const KEY_STATUS = "0x0000000000000000000000000000000000000a02";
const VERIFY = "0x0000000000000000000000000000000000000a01";
const mockKS = art("MockPQC.sol", "MockPQCKeyStatus");
await test.setCode({ address: KEY_STATUS, bytecode: mockKS.deployed });
await test.setCode({ address: VERIFY, bytecode: art("MockPQC.sol", "MockPQCVerify").deployed });
const fakePubkey = (a: Address) => {
  // 2,592 deterministic bytes per account
  let out: Hex = "0x";
  for (let i = 0; out.length < 2 + 2592 * 2; i++) out = concat([out, keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [a, BigInt(i)]))]);
  return `0x${out.slice(2, 2 + 2592 * 2)}` as Hex;
};
for (const a of [admin, lp, buyer]) {
  await send(admin, KEY_STATUS, mockKS.abi, "setKey", [a!.address, true, 1, fakePubkey(a!.address), true]);
}

// ---- canaries: real (derived) + a local-only test canary
const real = JSON.parse(readFileSync(resolve(REPO_ROOT, "deployments/canary.json"), "utf8")) as { address: Address; msg: string; dst: string };
const testKey = generatePrivateKey();
const testCanary = privateKeyToAccount(testKey);
const zero = "0x0000000000000000000000000000000000000000";
const canaries = [
  { addr: real.address, isTest: false, deadAt: 0n, reporter: zero, label: "Canary #1 (secp256k1, RFC 9380)", phrase: real.msg, dst: real.dst },
  { addr: testCanary.address, isTest: true, deadAt: 0n, reporter: zero, label: "TEST canary (demo key held by the team)", phrase: "", dst: "" },
];

// ---- deploy (same pool parameters as scripts/deploy.ts)
const QOR = 10n ** 18n;
const base = { admin: admin!.address, msgMode: 0, minDeposit: QOR / 100n, maxRateBps: 5000n, bountyBps: 100n };
const realPool = { ...base, canaryId: 0n, minDuration: 86400n, maxDuration: 365n * 86400n, cooldown: 3n * 86400n, claimWindow: 30n * 86400n, bountyCap: 10n * QOR, premiumRateBps: 100n };
const testPool = { ...base, canaryId: 1n, minDuration: 60n, maxDuration: 30n * 86400n, cooldown: 120n, claimWindow: 3600n, bountyCap: 1n * QOR, premiumRateBps: 2000n };
async function deploy(file: string, args: unknown[]) {
  const a = art(file, file.replace(".sol", ""));
  const hash = await wallet(admin!).deployContract({ abi: a.abi, bytecode: a.bytecode, args } as never);
  const r = await pub.waitForTransactionReceipt({ hash });
  return { address: getAddress(r.contractAddress!), hash, block: r.blockNumber };
}
const reg = await deploy("CanaryRegistry.sol", [canaries]);
const p0 = await deploy("CoverPool.sol", [{ registry: reg.address, ...realPool }]);
const p1 = await deploy("CoverPool.sol", [{ registry: reg.address, ...testPool }]);
const poolAbi = art("CoverPool.sol", "CoverPool").abi;

// ---- seed: LP deposits, buyer buys cover on the test pool
await send(lp!, p1.address, poolAbi, "deposit", [lp!.address], parseEther("20"));
await send(lp!, p0.address, poolAbi, "deposit", [lp!.address], parseEther("10"));
const quote = (await pub.readContract({ address: p1.address, abi: poolAbi, functionName: "quotePremium", args: [parseEther("2"), 3600n] })) as bigint;
await send(buyer!, p1.address, poolAbi, "buyCover", [buyer!.address, parseEther("2"), 3600n, pad("0x0")], quote);

const str = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "bigint" ? v.toString() : v]));
const dep = {
  network: "LOCAL anvil (precompiles mocked)",
  cosmosChainId: "qorechain-diana",
  evmChainId: 9800,
  deployedAt: new Date().toISOString(),
  deployer: admin!.address,
  msgMode: 0,
  deployBlock: reg.block.toString(),
  registry: reg.address,
  registryTx: reg.hash,
  pools: { "0": p0.address, "1": p1.address },
  poolInfo: {
    "0": { address: p0.address, canaryId: 0, label: "Real canary pool", tx: p0.hash, block: p0.block.toString(), config: str(realPool) },
    "1": { address: p1.address, canaryId: 1, label: "Test canary pool", tx: p1.hash, block: p1.block.toString(), config: str(testPool) },
  },
  canaries: canaries.map((c, id) => ({ id, address: c.addr, isTest: c.isTest, label: c.label, msg: c.phrase, dst: c.dst })),
};
writeFileSync(resolve(REPO_ROOT, "deployments/local.json"), JSON.stringify(dep, null, 2) + "\n");
writeFileSync(resolve(REPO_ROOT, "app/.env.localchain"), `VITE_EVM_RPC_URL=${RPC}\n`);

// ---- helper for killing the local test canary from another terminal
const breakDigest = (await pub.readContract({ address: reg.address, abi: art("CanaryRegistry.sol", "CanaryRegistry").abi, functionName: "breakDigest", args: [1n, admin!.address] })) as Hex;
const sig = await sign({ hash: breakDigest, privateKey: testKey });
console.log(JSON.stringify({ registry: reg.address, pools: dep.pools, admin: admin!.address, lp: lp!.address, buyer: buyer!.address }, null, 2));
console.log(`kill the local test canary:\n  cast send ${reg.address} "reportBreak(uint256,address,uint8,bytes32,bytes32)" 1 ${admin!.address} ${Number(sig.v)} ${sig.r} ${sig.s} --private-key ${LOCAL_KEYS[0]} --rpc-url ${RPC}`);
console.log(`mock ML-DSA signature for (owner, digest): 0x ‖ keccak256(fakePubkey(owner) ‖ digest) ‖ 4,595 zero bytes; fakePubkey is in this file.`);
