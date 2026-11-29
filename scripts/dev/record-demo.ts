/**
 * Records the demo video (plan 09 script) from the LIVE app with Playwright driving the installed Chrome.
 *   pnpm --filter scripts dev:record-demo [--url https://canary-ashen.vercel.app]
 * Real testnet txs as buyer1 (buy cover, signed claim) and reporter (kill the TEST canary). The wallet is played
 * by this script (same rule as dev/signer-proxy.ts: buyer1's key from .env signs EVM txs; the page sees only the
 * address and tx hashes). The ML-DSA signature comes from the same code as `pnpm pq:sign`. Captions and a terminal
 * panel are drawn on the page instead of a voice-over. Output: scratch/video/canary-demo.webm (not committed).
 * Kills the test canary: deploy a fresh test pool afterwards (pnpm --filter scripts deploy:test-fresh).
 */
import { exec } from "node:child_process";
import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs, promisify } from "node:util";
import { chromium, type Page } from "playwright-core";
import { hexToBigInt, type Address, type Hex } from "viem";
import { config } from "../config.js";
import { REPO_ROOT } from "../lib/env.js";
import { publicClient, walletFor } from "../lib/evm.js";
import { MODE_QOREX, MODE_RAW, pqSignDigest } from "../lib/pq.js";
import { loadAccount } from "../lib/qore.js";

const { values } = parseArgs({ options: { url: { type: "string", default: "https://canary-ashen.vercel.app" }, rehearse: { type: "boolean" } } });
const BASE = values.url!;
const run = promisify(exec);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const OUT = resolve(REPO_ROOT, "scratch", "video");
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const acct = await loadAccount("buyer1");
const address = acct.evm as Address;
const wallet = walletFor(acct);
const big = (h: unknown) => (typeof h === "string" ? hexToBigInt(h as Hex) : undefined);

async function rpc(method: string, params: unknown[] = []): Promise<unknown> {
  switch (method) {
    case "eth_accounts":
    case "eth_requestAccounts":
      return [address];
    case "eth_chainId":
      return `0x${config.evmChainId.toString(16)}`;
    case "wallet_switchEthereumChain":
    case "wallet_addEthereumChain":
      return null;
    case "eth_sendTransaction": {
      const tx = (params[0] ?? {}) as Record<string, unknown>;
      const hash = await wallet.sendTransaction({
        to: tx.to as Address,
        data: tx.data as Hex | undefined,
        value: big(tx.value),
        gas: big(tx.gas),
        maxFeePerGas: big(tx.maxFeePerGas),
        maxPriorityFeePerGas: big(tx.maxPriorityFeePerGas),
      });
      console.log(`  tx ${hash}`);
      return hash;
    }
    default: {
      const r = await publicClient.request({ method: method as never, params: params as never });
      return JSON.parse(JSON.stringify(r, (_, v) => (typeof v === "bigint" ? `0x${v.toString(16)}` : v)));
    }
  }
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: OUT, size: { width: 1440, height: 900 } } });
await context.exposeFunction("__canaryRpc", rpc);
// Plain-text init script: tsx adds a __name() helper to compiled functions that doesn't exist in the page.
await context.addInitScript({
  content: `
  (() => {
    window.ethereum = {
      isMetaMask: true,
      request: ({ method, params }) => window.__canaryRpc(method, params),
      on() {},
      removeListener() {},
    };
    const el = (id, css) => {
      let e = document.getElementById(id);
      if (!e) { e = document.createElement("div"); e.id = id; e.setAttribute("style", css); document.body.appendChild(e); }
      return e;
    };
    window.__caption = (t) => {
      const e = el("demo-caption", "position:fixed;left:50%;bottom:28px;transform:translateX(-50%);max-width:1100px;z-index:99999;background:rgba(14,15,18,.92);color:#fff;border:2px solid #F5C518;border-radius:14px;padding:14px 26px;font:600 24px/1.35 system-ui,Segoe UI,sans-serif;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.5)");
      e.textContent = t; e.style.display = t ? "block" : "none";
    };
    window.__term = (lines) => {
      const e = el("demo-term", "position:fixed;right:24px;top:110px;width:640px;z-index:99998;background:#05060a;color:#9ef0b4;border:1px solid #3ecf6e;border-radius:10px;padding:14px 16px;font:15px/1.5 Consolas,monospace;white-space:pre-wrap;word-break:break-all;box-shadow:0 8px 30px rgba(0,0,0,.6)");
      e.textContent = lines.join(String.fromCharCode(10)); e.style.display = lines.length ? "block" : "none";
    };
  })();`,
});
const page = await context.newPage();

const caption = (p: Page, t: string) => p.evaluate(`window.__caption(${JSON.stringify(t)})`);
const term = (p: Page, l: string[]) => p.evaluate(`window.__term(${JSON.stringify(l)})`);
const nav = (label: string) => page.getByRole("link", { name: label, exact: true }).first().click();
const trim = (s: string) => s.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith(">")).map((l) => (l.length > 110 ? `${l.slice(0, 107)}…` : l));

console.log("recording…");
// 1 — home
await page.goto(BASE);
await page.getByText("ALIVE").first().waitFor({ timeout: 30_000 });
await caption(page, "Bitcoin and Ethereum keys break on Q-Day. Nobody knows when. Canary is the tripwire — and the cover.");
await sleep(6000);
await page.getByRole("button", { name: "Connect wallet" }).click();
await caption(page, "Two canaries on QoreChain testnet: the real one, and a TEST one whose key we hold for the demo.");
await sleep(5000);

// 2 — verify the real canary
await page.getByRole("link", { name: "Verify this canary" }).first().click();
await caption(page, "The real canary's public key is hash_to_curve(phrase), RFC 9380. Nobody ever knew its private key.");
await sleep(3000);
await page.getByRole("button", { name: "Re-derive in my browser" }).scrollIntoViewIfNeeded();
await sleep(1500);
await page.getByRole("button", { name: "Re-derive in my browser" }).click();
await page.getByText("MATCH").first().waitFor();
await caption(page, "Re-derived in the browser: same address as on-chain. Only a quantum computer could sign for it.");
await sleep(5000);

// 3 — buy cover on the test pool
await nav("Test pool");
await caption(page, "LPs deposit QOR and earn premiums. Buyers get cover. This test pool also accepts QoreX wallet signatures.");
await sleep(4000);
const cover = page.locator("section").filter({ hasText: "Buy cover" }).last();
await cover.scrollIntoViewIfNeeded();
await cover.locator("input").nth(0).fill("1");
await cover.locator("input").nth(1).fill("30");
const note = cover.locator("textarea");
await note.scrollIntoViewIfNeeded();
await page.waitForFunction(`!document.querySelector("textarea")?.disabled`, undefined, { timeout: 30_000 });
await note.pressSequentially("Protects my cold wallet bc1q…7xk. If this pays out, move funds to the new PQ vault.", { delay: 18 });
await caption(page, "A private note, sealed in the browser with QoreSeal (ML‑KEM‑1024). Only its hash goes on-chain.");
await sleep(4500);
await cover.getByRole("button", { name: "Buy cover" }).click();
await cover.getByText("Done.").waitFor({ timeout: 90_000 });
await caption(page, "Bought 1 QOR of cover for 30 minutes, with a sealed note — a real transaction on QoreChain testnet.");
await sleep(4000);

const kill = values.rehearse ? Promise.resolve({ stdout: "" }) : run("pnpm demo:kill", { cwd: REPO_ROOT, maxBuffer: 1 << 20 });
// 4 — setup: key + scoped window (the kill starts now, so its run time overlaps this shot)
await nav("Setup");
await caption(page, "Every transaction runs inside a scoped EVM window: only Canary's three contracts are allowed.");
await page.getByText("5. Scoped EVM window").scrollIntoViewIfNeeded();
await sleep(6000);

if (values.rehearse) {
  await context.close();
  await browser.close();
  console.log("rehearsal stopped before the kill (steps 1-4 OK)");
  process.exit(0);
}

// 5 — kill the test canary
await nav("Home");
await caption(page, "This is the TEST canary. We hold its key, so we can kill it on camera. Watch the app.");
await term(page, ["PS canary> pnpm demo:kill"]);
const t0 = Date.now();
const killOut = await kill;
await term(page, ["PS canary> pnpm demo:kill", ...trim(killOut.stdout).slice(-4)]);
await page.getByText("DEAD: TEST canary").waitFor({ timeout: 60_000 });
console.log(`  banner ${((Date.now() - t0) / 1000).toFixed(1)} s after the kill started`);
await caption(page, "ECDSA signature proven on-chain → the app turns red by itself. Claims are open.");
await sleep(5000);
await term(page, []);

// 6 — PQ-signed claim
await page.getByRole("link", { name: "Claim my cover" }).click();
const sealed = page.getByText("Sealed note (QoreSeal").first();
await sealed.waitFor({ timeout: 30_000 });
await sealed.scrollIntoViewIfNeeded();
await page.getByText("matches the on-chain hash").first().waitFor({ timeout: 30_000 });
await caption(page, "My sealed note: the saved envelope matches the on-chain hash. Only my ML‑KEM key can open it.");
await sleep(4500);
await caption(page, "ECDSA is now broken, so Canary doesn't trust it. The claim needs my post-quantum signature.");
await sleep(3000);
await page.getByRole("button", { name: /^Claim / }).first().click();
const dialog = page.getByRole("dialog");
await dialog.waitFor();
const cmd = (await dialog.locator("code").innerText()).replace(/\s+/g, " ");
const digest = cmd.match(/--digest (0x[0-9a-f]{64})/)![1] as Hex;
const mode = cmd.includes("--mode qorex") ? MODE_QOREX : MODE_RAW;
await caption(page, "No QoreX in this browser, so the Canary CLI signs with ML-DSA-87, in QoreX's exact message format.");
await term(page, [`PS canary> ${cmd}`]);
await sleep(4000);
const sig = await pqSignDigest("buyer1", digest, mode);
await term(page, [`PS canary> ${cmd}`, "Signed as buyer1; verified locally and by pqcVerify. 4627 bytes:", `${sig.slice(0, 96)}…`]);
await sleep(2500);
await dialog.locator("#pq-sig").fill(sig);
await caption(page, "Pasted: 4,627 bytes. The app checks it with pqcVerify first; the contract checks it again on-chain.");
await sleep(3500);
await term(page, []);
await dialog.getByRole("button", { name: /Verify and send/ }).click();
await dialog.getByText("Done.").waitFor({ timeout: 90_000 });
await caption(page, "Paid — authorised by an ML-DSA-87 signature, verified on-chain by pqcVerify.");
await sleep(5000);
await dialog.getByRole("button", { name: "Close" }).click();
await page.getByText("Paid").first().waitFor({ timeout: 30_000 });
await sleep(2000);

// 7 — the real canary can't be faked
await caption(page, "And the real canary can't be faked: a forged break proof is refused.");
await term(page, ["PS canary> pnpm demo:try-real"]);
const tr = await run("pnpm demo:try-real", { cwd: REPO_ROOT, maxBuffer: 1 << 20 });
await term(page, ["PS canary> pnpm demo:try-real", ...trim(tr.stdout)]);
await sleep(6000);
await term(page, []);

// 8 — README requirements
await page.goto("https://github.com/softalpha0/canary#category-requirements");
await page.waitForLoadState("domcontentloaded");
await sleep(2000);
await page.evaluate(`(document.getElementById("user-content-category-requirements") || {}).scrollIntoView ? document.getElementById("user-content-category-requirements").scrollIntoView() : window.scrollTo(0, 2600)`);
await caption(page, "Scoped EVM windows · pqcVerify · two-stage QCAI audit · 107 Foundry tests. Canary.");
await sleep(7000);

await context.close();
await browser.close();
const file = readdirSync(OUT).find((f) => f.endsWith(".webm"))!;
renameSync(resolve(OUT, file), resolve(OUT, "canary-demo.webm"));
console.log(`video → ${resolve(OUT, "canary-demo.webm")}`);
