# Canary — a Q-Day tripwire with post-quantum payouts

> A public key nobody can sign for. If anyone ever does, ECDSA is broken, and every policy pays out to an ML-DSA-87 signature.

**Testnet demonstration, not insurance. No real funds.** Built for the QoreChain *Build Before Q-Day* hackathon, category **Post-Quantum dApp**. Licence: Apache-2.0.

![Canary cover](docs/cover.png)

▶ **[Demo video (2:01)](https://youtu.be/_ZX57y_zcz4)** · **Live app:** https://canary-ashen.vercel.app · **Project page:** https://build.qorechain.io/p/canary-2 · **[Submission checklist](docs/SUBMISSION_CHECKLIST.md)**

## What it does

Canary publishes a secp256k1 public key whose private key nobody knows, because the point was hashed onto the curve from a public phrase. A valid signature from that key is public proof that elliptic-curve cryptography, which protects Bitcoin and Ethereum keys, has been broken. LPs underwrite cover in QOR and earn premiums; buyers pay a premium for cover over a period. The moment anyone proves the break on-chain, every active policy can claim its full cover, and because ECDSA can no longer be trusted, every withdrawal and claim must be authorised by the owner's **ML-DSA-87** signature, checked on-chain with QoreChain's `pqcVerify`.

```mermaid
flowchart LR
  A["1 · Canary key<br/>hash_to_curve(phrase)<br/>nobody knows its private key"] --> B["2 · Cover pool<br/>LPs deposit QOR<br/>buyers buy cover"]
  B --> C["3 · Break proven<br/>reportBreak(ecrecover == canary)<br/>canary DEAD"]
  C --> D["4 · Claim<br/>ML-DSA-87 signature<br/>checked by pqcVerify → paid"]
```

## Why the canary can't be faked

- The real canary is `hash_to_curve("QoreChain Canary 2026 #1")` on secp256k1, per [RFC 9380](https://www.rfc-editor.org/rfc/rfc9380) (suite `secp256k1_XMD:SHA-256_SSWU_RO_`, DST `CANARY-V1-QORECHAIN_XMD:SHA-256_SSWU_RO_`). The point comes straight out of a hash, so nobody ever chose its discrete log. Address: `0xcE071018914e03Cb1eC2aD9e3EbbA7af87dB305D`.
- `CanaryRegistry.reportBreak` accepts only an `ecrecover` signature from that address over a digest binding chain, registry, canary id and reporter. There is no admin and no other way to mark it dead ([`CanaryRegistry.sol`](contracts/src/CanaryRegistry.sol)).
- **Verify it yourself:** `pnpm canary:verify` checks the RFC 9380 J.8.1 test vectors, re-derives the canary and compares it with the registry on-chain ([log](docs/spike-logs/m2-verify-canary.log)). The web app's **Re-derive in my browser** button does the same with `@noble/curves`. And `pnpm demo:try-real` shows a forged proof reverting with `InvalidBreakSignature` (E2E step 1).
- The **test canary** (#1) is a normal key the team holds, so the demo can kill it on camera. It has its own pool and is labelled TEST everywhere. It proves nothing about Q-Day.

## Post-quantum by design

`msg.sender` is never trusted for authority; it only pays gas. Money-moving functions take an explicit `owner` and that owner's ML-DSA-87 signature over a digest that binds domain, chain, contract, action, owner, nonce, deadline and parameters ([`PQAuth.sol`](contracts/src/lib/PQAuth.sol)).

| Action | Who signs (ML-DSA-87) | Checked by | Code | Testnet evidence |
|---|---|---|---|---|
| Request withdrawal | LP (owner of the shares) | `pqcKeyStatus` + `pqcVerify` | [`CoverPool.requestWithdraw`](contracts/src/CoverPool.sol) | [`0x00219dc6…6075`](https://explore.qore.network/tx/0x00219dc6cef0fd37254a38cbe07297a136f33e4db5746fc5f35d871832ab6075), [`0xc714b483…eb2d`](https://explore.qore.network/tx/0xc714b48391f77a0bbdafb1bfb22d11486a99da5ea82282b3128b17e75758eb2d) |
| Cancel withdrawal | LP | same | `cancelWithdraw` | [`0x0065518a…44b0`](https://explore.qore.network/tx/0x0065518ad624363be5b671f03395bb5ce1b9c7998bded31b0a82ad97034044b0) |
| Execute withdrawal (binds recipient) | LP | same | `executeWithdraw` | [`0x60570d2d…7496`](https://explore.qore.network/tx/0x60570d2d89a491c79b5efddd35a0806b9e268290555832aec47bf19b7e2d7496) |
| **Claim payout** (binds recipient) | Policy owner | same | `claimPayout` | [`0xe5798076…7739`](https://explore.qore.network/tx/0xe57980767fbcb19a22755561712d5db4584676be99c0c4b92f34441200117739) |
| Pause cover / set premium rate | Pool admin | same | `setPaused`, `setPremiumRate` | unit tests (`test_admin_*`) |
| Deposit / buy cover | — (not sensitive) | owner must hold a registered, proven ML-DSA-87 key | `deposit`, `buyCover` | [`0x3452397f…a858`](https://explore.qore.network/tx/0x3452397fabe2620443ad2c7b22accf9f82b3689631b2925d013e5d10ebcba858), [`0x97a34baa…e99d`](https://explore.qore.network/tx/0x97a34baa7f7ee36a0c864fab15a70395e732fd38e54858df04daf83a8420e99d) |

**Two ways to sign:** on the test pool (QoreX mode) you can **sign in the browser with QoreX**: QoreX holds the ML-DSA-87 key and signs, your EVM wallet only submits ([D-015](docs/DECISIONS.md), first QoreX-signed tx [`0x541115bc…ee48`](https://explore.qore.network/tx/0x541115bc040c9d643a20f1342a33c746c50c0a335acbaa3a9054f5c1a0e1ee48)). Anywhere, signatures can come from the **Canary CLI** (`pnpm pq:sign`, Track B: `@qorechain/qoresign` derives the account's canonical ML-DSA-87 key, `@qorechain/pqc` signs the raw 32-byte digest). The app shows the exact command, validates the 4,627-byte signature and pre-checks it with a `pqcVerify` eth_call before sending. The real-canary pool keeps CLI-only signing (RAW mode), as deployed and audited.

**Sealed policy notes (QoreSeal):** when buying cover you can add a private note. It's encrypted in the browser with **ML-KEM-1024** (FIPS 203) to the owner's key in QoreChain's KEM registry; only its hash is stored in the policy. The owner reads it with `pnpm seal:open` ([D-016](docs/DECISIONS.md)).

## Category requirements

| Requirement | How Canary meets it | Code | Evidence |
|---|---|---|---|
| **Scoped EVM windows** | Every account sends EVM txs only inside a window scoped to Canary's three contracts; the app's Setup page and top bar show the scope and flag wrong targets | [`scripts/window.ts`](scripts/window.ts), [`app/src/pages/Setup.tsx`](app/src/pages/Setup.tsx) | Windows: lp1 `371A257D…697A`, buyer1 `F10972C3…9C90`, reporter `E2A31384…373C` ([DEPLOYMENTS](docs/DEPLOYMENTS.md)); a non-target refused on testnet ([SPIKES S2](docs/SPIKES.md)) |
| **`pqcVerify`** | All withdrawals, claims and admin actions verify the owner's ML-DSA-87 signature on-chain; fails closed if the precompile is absent | [`contracts/src/lib/PQAuth.sol`](contracts/src/lib/PQAuth.sol) | PQ-signed claim [`0xe5798076…7739`](https://explore.qore.network/tx/0xe57980767fbcb19a22755561712d5db4584676be99c0c4b92f34441200117739) and withdrawals (table above) |
| **Two-stage QCAI audit** | Stage 1 on the complete contracts, Stage 2 on the deployed code; all 9 findings triaged against the code and pinned by tests | [`docs/AUDIT.md`](docs/AUDIT.md) | [Stage 1 PDF](docs/audit/2026-11-28-stage1.pdf) (72/100, 6 findings) · [Stage 2 PDF](docs/audit/2026-11-29-stage2.pdf) (85/100, 3 findings) |
| **Foundry tests** | 113 tests incl. 7 invariants at 256 runs × depth 50; 100% line, branch and function coverage on `src/` | [`contracts/test/`](contracts/test) | `cd contracts && forge test` · [coverage](docs/evidence/coverage-2026-11-30.txt) |
| PQC key registration with proof | All four demo accounts register ML-DSA-87 with proof of possession; contracts require `possessionProven` | `scripts/accounts.ts`, `PQAuth.ownerKey` | Registration txs in [DEPLOYMENTS](docs/DEPLOYMENTS.md) |
| Hybrid ML-DSA-87 transactions | Native-lane sends and window openings are hybrid-signed | `scripts/lib/qore.ts` | Funding txs `670D2794…D0FE`, `3E98D192…C617`, `2DCE72F7…0805` |
| Solidity PQC signature check / key status | `PQAuth.verify` (pqcVerify 0x…0a01), `PQAuth.ownerKey` (pqcKeyStatus 0x…0a02) | [`PQAuth.sol`](contracts/src/lib/PQAuth.sol) | see above |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    APP["Canary web app<br/>Vite + React + wagmi/viem"]
    MM["EVM wallet<br/>(eth_secp256k1)"]
  end
  CLI["Canary CLI<br/>pnpm pq:sign (ML-DSA-87)"]
  subgraph Chain["QoreChain testnet (EVM 9800)"]
    REG["CanaryRegistry"]
    PR["CoverPool #0 (real canary)"]
    PT["CoverPool #1 (test canary)"]
    V["pqcVerify 0x…0a01"]
    K["pqcKeyStatus 0x…0a02"]
  end
  APP -- "eth_call, window status" --> Chain
  APP -- "digest → command" --> CLI
  CLI -- "4,627-byte signature" --> APP
  APP -- "EVM tx in a scoped window" --> MM --> PR & PT & REG
  PR & PT -- isDead --> REG
  PR & PT -- verify --> V
  PR & PT -- key lookup --> K
```

Details: [`docs/plan/02_ARCHITECTURE.md`](docs/plan/02_ARCHITECTURE.md). Threats and mitigations, each linked to a test: [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md).

## Try it

**Live app: https://canary-ashen.vercel.app** (QoreChain testnet). Contracts on chain 9800:

| Contract | Address |
|---|---|
| CanaryRegistry | `0x250669c6d28aee7364671965cbd6fe7db8aef180` (current; the real pool reads the original `0x0400…6A6E`) |
| CoverPool #0 (real canary) | `0xaFd25538E37dF8dC919e0c89D8EF48123295e608` |
| CoverPool #1 (test canary) | `0xcE4FB475980A67A01bd6138Bd9e469Bc9DfB5AE7` (QoreX mode: claims and withdrawals can be signed in the browser with QoreX; earlier test canaries were killed in the E2E run and the video) |

Setup in five steps (the app's `/setup` page checks each one live):

1. EVM wallet with an **eth_secp256k1** account (coin type 60) on QoreChain Testnet, EVM chain 9800.
2. Testnet QOR from the faucet (dashboard.qorechain.io).
3. Register the account's ML-DSA-87 key **with proof of possession**: `pnpm accounts register <name>`.
4. Open a window scoped to Canary's contracts: `pnpm window open-scoped --account <name>`.
5. Open the app: deposit, buy cover, and sign withdrawals and claims with `pnpm pq:sign`.

## Run it locally

Prerequisites: Node 20+, pnpm 10, [Foundry](https://getfoundry.sh).

```bash
git clone https://github.com/softalpha0/canary && cd canary
git submodule update --init --recursive
pnpm install

# contracts
cd contracts && forge test && cd ..

# re-derive the canary and compare with the chain (no keys needed)
pnpm canary:verify
pnpm demo:try-real

# web app (reads deployments/testnet.json)
pnpm --filter app dev          # http://localhost:5173
pnpm --filter app test         # Vitest

# scripts that send transactions need demo accounts in .env
cp .env.example .env && pnpm accounts create
```

Local click-through without testnet (PQC precompiles mocked on anvil): `anvil --chain-id 9800`, then `pnpm --filter scripts dev:local-chain` and `pnpm --filter app dev:local`.

## Deployments

All addresses, tx hashes and block numbers: [`docs/DEPLOYMENTS.md`](docs/DEPLOYMENTS.md). Live, from the chain: the app's [activity feed](https://canary-ashen.vercel.app/activity) lists every deposit, cover purchase, ML-DSA-signed withdrawal and claim, and canary death. Spikes that settled every open question about the chain: [`docs/SPIKES.md`](docs/SPIKES.md).

Demo accounts (testnet):

| Name | qor1 |
|---|---|
| deployer (admin) | `qor1885f205uag99tre7u0zdmr3m7ny0veg44r84qw` |
| lp1 | `qor1gxz8l449kqnrm8wene9c6xe5hdw3uatdqr0djr` |
| buyer1 | `qor1sctcz4y873z9anv3xn3azjrvd0c42k2vme7uuy` |
| reporter | `qor1fww04y96ggj9desg6xx8333hr4262yvt5h6rg4` |

## Security

- Threat model: [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md) (16 threats, each mitigation linked to a test).
- QCAI audit: [`docs/AUDIT.md`](docs/AUDIT.md). Stage 1: 72/100, 6 findings; Stage 2 (deployed code): 85/100, 3 findings. All checked against the code; none needed a contract change; each is pinned by a test.
- End-to-end on testnet (ALL PASS): real canary refuses a forged proof, test canary killed, ML-DSA-signed claim paid, replay reverts, bounty paid ([log](docs/spike-logs/m4-e2e.log)).
- **Known limits:** parametric, not indemnity; a quantum attacker might not report; one curve (secp256k1); signing via the CLI, not yet a wallet; testnet only; the QCAI audit is AI-assisted, not a professional audit.

## How it was built

Solidity 0.8.24 + Foundry; TypeScript scripts (tsx, viem, `@qorechain/sdk`, `@qorechain/pqc`, `@qorechain/qoresign`); React 18 + Vite + wagmi + Tailwind. Built by one developer with an AI coding agent: see [`AI_USAGE.md`](AI_USAGE.md). Every plan change is in [`docs/DECISIONS.md`](docs/DECISIONS.md).

Timeline: plan and spikes 22 Nov · contracts, tests and scripts 22–23 Nov · web app, Stage 1 audit, testnet deploy, browser walkthrough and E2E 28 Nov · Stage 2, video and submission 29 Nov – 2 Dec.

## Credits

- QoreChain kits: [`@qorechain/sdk`](https://www.npmjs.com/package/@qorechain/sdk), [`@qorechain/pqc`](https://www.npmjs.com/package/@qorechain/pqc), [`@qorechain/qoresign`](https://www.npmjs.com/package/@qorechain/qoresign), [`@qorechain/qoreseal`](https://www.npmjs.com/package/@qorechain/qoreseal); the QoreX extension; precompiles `pqcVerify` and `pqcKeyStatus`; QCAI auditor.
- [OpenZeppelin Contracts](https://github.com/OpenZeppelin/openzeppelin-contracts) v5.4.0 (`ReentrancyGuard`, `Math`), [forge-std](https://github.com/foundry-rs/forge-std), [Foundry](https://getfoundry.sh).
- [`@noble/curves`](https://github.com/paulmillr/noble-curves) (RFC 9380 hash-to-curve), [viem](https://viem.sh), [wagmi](https://wagmi.sh), [TanStack Query](https://tanstack.com/query), [React](https://react.dev), [React Router](https://reactrouter.com), [Vite](https://vite.dev), [Tailwind CSS](https://tailwindcss.com), [Vitest](https://vitest.dev), [tsx](https://tsx.is).
- [RFC 9380](https://www.rfc-editor.org/rfc/rfc9380) Hashing to Elliptic Curves; [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) ML-DSA.

## Licence

[Apache-2.0](LICENSE)
