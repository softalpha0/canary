/**
 * Dev-only stand-in for MetaMask (M3 walkthrough in a browser without the extension), bound to 127.0.0.1.
 *   pnpm --filter scripts dev:signer --account buyer1
 * - JSON-RPC on http://127.0.0.1:8546: eth_accounts / eth_requestAccounts → the account; eth_sendTransaction →
 *   signed here with the account's EVM key from .env and sent with eth_sendRawTransaction; everything else is
 *   forwarded to the testnet RPC. The page only ever sees the address and tx hashes.
 * - GET /pq-sign?owner=0x…&digest=0x… → the same code as `pnpm pq:sign` (Track B), returning the signature hex.
 * Keys never leave this process and are never printed. Demo accounts only.
 */
import { createServer } from "node:http";
import { parseArgs } from "node:util";
import { hexToBigInt, type Address, type Hex } from "viem";
import { ACCOUNT_NAMES, config, type AccountName } from "../config.js";
import { publicClient, walletFor } from "../lib/evm.js";
import { accountNameFor, pqSignDigest } from "../lib/pq.js";
import { loadAccount } from "../lib/qore.js";

const { values } = parseArgs({ options: { account: { type: "string", default: "buyer1" }, port: { type: "string", default: "8546" } } });
const name = values.account as AccountName;
if (!ACCOUNT_NAMES.includes(name)) throw new Error(`--account must be one of ${ACCOUNT_NAMES.join(", ")}`);
const acct = await loadAccount(name);
const address = acct.evm as Address;
const wallet = walletFor(acct);

type Rpc = { id: unknown; method: string; params?: unknown[] };
const big = (h: unknown) => (typeof h === "string" ? hexToBigInt(h as Hex) : undefined);

async function handle(req: Rpc): Promise<unknown> {
  switch (req.method) {
    case "eth_accounts":
    case "eth_requestAccounts":
      return [address];
    case "eth_chainId":
      return `0x${config.evmChainId.toString(16)}`;
    case "wallet_switchEthereumChain":
    case "wallet_addEthereumChain":
      return null;
    case "wallet_requestPermissions":
    case "wallet_getPermissions":
      return [{ parentCapability: "eth_accounts" }];
    case "eth_sendTransaction": {
      const tx = (req.params?.[0] ?? {}) as Record<string, unknown>;
      if (String(tx.from).toLowerCase() !== address.toLowerCase()) throw new Error(`from must be ${address}`);
      const hash = await wallet.sendTransaction({
        to: tx.to as Address,
        data: tx.data as Hex | undefined,
        value: big(tx.value),
        gas: big(tx.gas),
        maxFeePerGas: big(tx.maxFeePerGas),
        maxPriorityFeePerGas: big(tx.maxPriorityFeePerGas),
      });
      console.log(`${name} sent ${hash}`);
      return hash;
    }
    default:
      return publicClient.request({ method: req.method as never, params: req.params as never });
  }
}

createServer(async (req, res) => {
  const origin = req.headers.origin ?? "";
  const allowed = ["http://localhost:5173", "http://localhost:5174", "https://canary-ashen.vercel.app"];
  if (allowed.includes(origin)) res.setHeader("access-control-allow-origin", origin);
  // Chrome's private-network access check: a public page calling 127.0.0.1 sends this preflight header.
  res.setHeader("access-control-allow-private-network", "true");
  res.setHeader("access-control-allow-headers", "content-type");
  if (req.method === "OPTIONS") return void res.end();
  try {
    if (req.method === "GET" && req.url?.startsWith("/pq-sign")) {
      const u = new URL(req.url, "http://127.0.0.1");
      const owner = u.searchParams.get("owner") as Address;
      const sig = await pqSignDigest(await accountNameFor(owner), u.searchParams.get("digest") as Hex);
      console.log(`pq-sign for ${owner}: ${(sig.length - 2) / 2} bytes`);
      return void res.end(sig);
    }
    let body = "";
    for await (const c of req) body += c;
    const rpc = JSON.parse(body) as Rpc;
    try {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ jsonrpc: "2.0", id: rpc.id, result: await handle(rpc) }, (_, v) => (typeof v === "bigint" ? `0x${v.toString(16)}` : v)));
    } catch (e) {
      const err = e as { code?: number; message?: string; data?: unknown; cause?: { data?: unknown } };
      res.end(JSON.stringify({ jsonrpc: "2.0", id: rpc.id, error: { code: err.code ?? -32000, message: err.message ?? String(e), data: err.data ?? err.cause?.data } }));
    }
  } catch (e) {
    res.statusCode = 500;
    res.end(String((e as Error).message));
  }
}).listen(Number(values.port), "127.0.0.1", () => console.log(`signer for ${name} ${address} on http://127.0.0.1:${values.port}`));
