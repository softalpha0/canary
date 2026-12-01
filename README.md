# Canary — a Q-Day tripwire with post-quantum payouts

> A cover pool that pays out the moment anyone proves the crypto behind Bitcoin and Ethereum keys has been broken. Only post-quantum signatures can move its money.

**Testnet demonstration, not insurance. No real funds.** QoreChain *Build Before Q-Day* hackathon, category **Post-Quantum dApp**. Apache-2.0.

![Canary cover](docs/cover.png)

▶ **[Demo video (2:01)](https://youtu.be/_ZX57y_zcz4)** · **[Live app](https://canary-ashen.vercel.app)** · **[Project page](https://build.qorechain.io/p/canary-2)** · **[Submission checklist](docs/SUBMISSION_CHECKLIST.md)**

## What it does

Nobody knows when Q-Day arrives: the day a quantum computer breaks the ECDSA keys behind Bitcoin and Ethereum. There is no way to hedge it, and protection built on ECDSA fails exactly when it's needed.

1. **Canary:** a secp256k1 key nobody holds the private key for. A signature from it proves ECDSA is broken.
2. **Pool:** LPs deposit QOR and earn premiums; buyers pay for cover over a period. Fully collateralised, so every claim is payable.
3. **Trigger:** the first valid canary signature on-chain kills it, and every policy active at that moment claims in full. Parametric: no proof of loss.
4. **Post-quantum authority:** withdrawals, claims and admin actions need the owner's **ML-DSA-87** signature, checked on-chain by `pqcVerify`. A broken ECDSA key can send transactions but can't take the money.

```mermaid
flowchart LR
  A["1 · Canary key<br/>hash_to_curve(phrase)<br/>no private key exists"] --> B["2 · Cover pool<br/>LPs deposit QOR<br/>buyers buy cover"]
  B --> C["3 · Break proven<br/>ecrecover == canary<br/>canary DEAD"]
  C --> D["4 · Claim<br/>ML-DSA-87 signature<br/>checked by pqcVerify → paid"]
```

## Why the canary can't be faked

- `"QoreChain Canary 2026 #1"` is hashed onto the curve with [RFC 9380](https://www.rfc-editor.org/rfc/rfc9380) (suite `secp256k1_XMD:SHA-256_SSWU_RO_`, DST `CANARY-V1-QORECHAIN_XMD:SHA-256_SSWU_RO_`). No private key was ever chosen. Address: `0xcE071018914e03Cb1eC2aD9e3EbbA7af87dB305D`.
- Signing for it means solving discrete log, which is what a quantum computer would do. `reportBreak` accepts only an `ecrecover` signature from that address, bound to chain, registry, canary id and reporter. No admin, no other way to kill it ([`CanaryRegistry.sol`](contracts/src/CanaryRegistry.sol)).
- **Check it yourself:** `pnpm canary:verify` runs the five RFC 9380 test vectors and compares the derived canary with the chain ([log](docs/spike-logs/m2-verify-canary.log)); the app's **Re-derive in my browser** does the same; `pnpm demo:try-real` shows a forged proof reverting.
- The **test canary** (#1) is a key the team holds so the demo can kill it. Own pool, labelled TEST everywhere.

## Post-quantum by design

`msg.sender` only pays gas; it never grants authority. Money-moving functions take an explicit `owner` and their ML-DSA-87 signature over a digest binding chain, contract, action, owner, nonce, deadline and parameters (including the recipient), so a signed claim can't be redirected or replayed. Without the PQC precompiles, every authorised function refuses ([`PQAuth.sol`](contracts/src/lib/PQAuth.sol)).

| Action | Signed by (ML-DSA-87) | Testnet evidence |
|---|---|---|
| Request / cancel withdrawal | LP | [`0x00219dc6…6075`](https://explore.qore.network/tx/0x00219dc6cef0fd37254a38cbe07297a136f33e4db5746fc5f35d871832ab6075), [`0xc714b483…eb2d`](https://explore.qore.network/tx/0xc714b48391f77a0bbdafb1bfb22d11486a99da5ea82282b3128b17e75758eb2d), [`0x0065518a…44b0`](https://explore.qore.network/tx/0x0065518ad624363be5b671f03395bb5ce1b9c7998bded31b0a82ad97034044b0) |
| Execute withdrawal (binds recipient) | LP | [`0x60570d2d…7496`](https://explore.qore.network/tx/0x60570d2d89a491c79b5efddd35a0806b9e268290555832aec47bf19b7e2d7496) |
| **Claim payout** (binds recipient) | Policy owner | [`0xe5798076…7739`](https://explore.qore.network/tx/0xe57980767fbcb19a22755561712d5db4584676be99c0c4b92f34441200117739) |
| Pause cover / set premium rate | Pool admin | unit tests (`test_admin_*`) |
| Deposit / buy cover | not sensitive; owner must hold a registered, proven ML-DSA-87 key | [`0x3452397f…a858`](https://explore.qore.network/tx/0x3452397fabe2620443ad2c7b22accf9f82b3689631b2925d013e5d10ebcba858), [`0x97a34baa…e99d`](https://explore.qore.network/tx/0x97a34baa7f7ee36a0c864fab15a70395e732fd38e54858df04daf83a8420e99d) |

- **QoreX in the browser** (test pool): QoreX signs with the ML-DSA-87 key, MetaMask pays gas ([D-015](docs/DECISIONS.md), first tx [`0x541115bc…ee48`](https://explore.qore.network/tx/0x541115bc040c9d643a20f1342a33c746c50c0a335acbaa3a9054f5c1a0e1ee48)).
- **Canary CLI** (any pool): `pnpm pq:sign` signs the raw digest (`@qorechain/qoresign` + `@qorechain/pqc`); the app shows the command and pre-checks the signature with `pqcVerify`. The real-canary pool is CLI-only, as audited.
- **QoreSeal notes:** a private note per policy, encrypted in the browser with **ML-KEM-1024**; only its hash goes on-chain ([D-016](docs/DECISIONS.md)).

## Engineering decisions

- **Testnet first:** five spikes before any product code ([`SPIKES.md`](docs/SPIKES.md)) found that the chain charges ≥ 50% of the gas limit (so limits come from estimates), log queries cap at 10,000 blocks, and out-of-scope window refusals read as "exhausted".
- **No front-running the trigger:** withdrawals have a cooldown; if the canary dies mid-cooldown, LPs get only what's left after liabilities.
- **No share inflation:** virtual-offset share maths plus a minimum deposit.
- Every plan change, with its reason: [`DECISIONS.md`](docs/DECISIONS.md).

## Category requirements

| Requirement | How Canary meets it | Code | Evidence |
|---|---|---|---|
| **Scoped EVM windows** | EVM txs only inside windows scoped to Canary's contracts | [`scripts/window.ts`](scripts/window.ts), [`Setup.tsx`](app/src/pages/Setup.tsx) | Windows: lp1 `371A257D…697A`, buyer1 `F10972C3…9C90`, reporter `E2A31384…373C` ([DEPLOYMENTS](docs/DEPLOYMENTS.md)); non-target refused ([SPIKES S2](docs/SPIKES.md)) |
| **`pqcVerify`** | Every withdrawal, claim and admin action; fails closed | [`PQAuth.sol`](contracts/src/lib/PQAuth.sol) | Claim [`0xe5798076…7739`](https://explore.qore.network/tx/0xe57980767fbcb19a22755561712d5db4584676be99c0c4b92f34441200117739) and withdrawals above |
| **Two-stage QCAI audit** | Stage 2 on the deployed code; 9 findings, each pinned by a test, none needed a contract change | [`AUDIT.md`](docs/AUDIT.md) | [Stage 1](docs/audit/2026-11-28-stage1.pdf) 72/100 · [Stage 2](docs/audit/2026-11-29-stage2.pdf) 85/100 |
| **Foundry tests** | 113 tests, 7 invariants at 256 × 50; 100% line/branch/function coverage | [`contracts/test/`](contracts/test) | `cd contracts && forge test` · [coverage](docs/evidence/coverage-2026-11-30.txt) |
| PQC key registration with proof | Required by the contracts (`possessionProven`) | `scripts/accounts.ts`, `PQAuth.ownerKey` | [DEPLOYMENTS](docs/DEPLOYMENTS.md) |
| Hybrid ML-DSA-87 transactions | Native sends and window openings | `scripts/lib/qore.ts` | `670D2794…D0FE`, `3E98D192…C617`, `2DCE72F7…0805` |
| Solidity PQC signature check / key status | `PQAuth.verify` (pqcVerify 0x…0a01), `PQAuth.ownerKey` (pqcKeyStatus 0x…0a02) | [`PQAuth.sol`](contracts/src/lib/PQAuth.sol) | see above |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    APP["Canary web app<br/>Vite + React + wagmi/viem"]
    MM["EVM wallet<br/>(eth_secp256k1)"]
    QX["QoreX<br/>ML-DSA-87 signArbitrary"]
  end
  CLI["Canary CLI<br/>pnpm pq:sign"]
  subgraph Chain["QoreChain testnet (EVM 9800)"]
    REG["CanaryRegistry"]
    PR["CoverPool #0 (real canary)"]
    PT["CoverPool #1 (test canary)"]
    V["pqcVerify 0x…0a01"]
    K["pqcKeyStatus 0x…0a02"]
  end
  APP -- "digest" --> QX & CLI
  QX & CLI -- "4,627-byte signature" --> APP
  APP -- "EVM tx in a scoped window" --> MM --> PR & PT & REG
  PR & PT -- isDead --> REG
  PR & PT -- verify --> V
  PR & PT -- key lookup --> K
```

Details: [`docs/plan/02_ARCHITECTURE.md`](docs/plan/02_ARCHITECTURE.md).

## Try it

**[canary-ashen.vercel.app](https://canary-ashen.vercel.app)** (QoreChain testnet, EVM chain 9800). The `/setup` page checks each step live:

1. EVM wallet with an **eth_secp256k1** account (coin type 60) on chain 9800.
2. Testnet QOR from the faucet (dashboard.qorechain.io).
3. Register the account's ML-DSA-87 key **with proof of possession**: `pnpm accounts register <name>`.
4. Open a window scoped to Canary's contracts: `pnpm window open-scoped --account <name>`.
5. Deposit, buy cover, and sign withdrawals and claims with QoreX or `pnpm pq:sign`.

## Run it locally

Prerequisites: Node 20+, pnpm 10, [Foundry](https://getfoundry.sh).

```bash
git clone https://github.com/softalpha0/canary && cd canary
git submodule update --init --recursive
pnpm install

cd contracts && forge test && cd ..   # 113 tests
pnpm canary:verify                     # re-derive the canary, compare with the chain (no keys needed)
pnpm demo:try-real                     # a forged proof for the real canary reverts

pnpm --filter app dev                  # http://localhost:5173
pnpm --filter app test

cp .env.example .env && pnpm accounts create   # only for scripts that send transactions
```

Without testnet (PQC precompiles mocked on anvil): `anvil --chain-id 9800`, then `pnpm --filter scripts dev:local-chain` and `pnpm --filter app dev:local`.

## Deployments

| Contract (chain 9800) | Address |
|---|---|
| CanaryRegistry | `0x250669c6d28aee7364671965cbd6fe7db8aef180` (current; the real pool reads the original `0x0400…6A6E`) |
| CoverPool #0 (real canary) | `0xaFd25538E37dF8dC919e0c89D8EF48123295e608` |
| CoverPool #1 (test canary, QoreX mode) | `0xcE4FB475980A67A01bd6138Bd9e469Bc9DfB5AE7` (earlier test canaries were killed in the E2E run and the video) |

| Demo account | qor1 |
|---|---|
| deployer (admin) | `qor1885f205uag99tre7u0zdmr3m7ny0veg44r84qw` |
| lp1 | `qor1gxz8l449kqnrm8wene9c6xe5hdw3uatdqr0djr` |
| buyer1 | `qor1sctcz4y873z9anv3xn3azjrvd0c42k2vme7uuy` |
| reporter | `qor1fww04y96ggj9desg6xx8333hr4262yvt5h6rg4` |

Every address, tx hash and block: [`docs/DEPLOYMENTS.md`](docs/DEPLOYMENTS.md). Live from the chain: the app's [activity feed](https://canary-ashen.vercel.app/activity). On-chain code matches the source: `pnpm verify:bytecode`.

## Security

- **Threat model:** [`THREAT_MODEL.md`](docs/THREAT_MODEL.md), 16 threats, each mitigation linked to a test.
- **Attack tests:** share inflation, front-running, redirection, replay, re-entrancy, missing precompiles.
- **E2E on testnet (ALL PASS):** forged proof refused, test canary killed, ML-DSA claim paid, replay reverts, bounty paid ([log](docs/spike-logs/m4-e2e.log)).
- **Known limits:** parametric, not indemnity; a quantum attacker might stay silent; one curve; real-canary pool is CLI-signed; testnet only; the QCAI audit is AI-assisted.

## How it was built

Solo, with an AI coding agent, from a written plan with hard rules: no invented APIs, prove unknowns on testnet, tests first, no secrets in git. AI-assisted commits carry a `Co-Authored-By` trailer; see [`AI_USAGE.md`](AI_USAGE.md).

Stack: Solidity 0.8.24 + Foundry · TypeScript scripts (tsx, viem, `@qorechain/sdk`, `@qorechain/pqc`, `@qorechain/qoresign`) · React 18 + Vite + wagmi + Tailwind.

Timeline: plan and spikes 22 Nov · contracts, tests and scripts 22–23 Nov · web app, Stage 1, testnet deploy and E2E 28 Nov · Stage 2, QoreX, QoreSeal, video and submission 29 Nov – 2 Dec.

## Credits

- QoreChain: [`@qorechain/sdk`](https://www.npmjs.com/package/@qorechain/sdk), [`@qorechain/pqc`](https://www.npmjs.com/package/@qorechain/pqc), [`@qorechain/qoresign`](https://www.npmjs.com/package/@qorechain/qoresign), [`@qorechain/qoreseal`](https://www.npmjs.com/package/@qorechain/qoreseal), the QoreX extension, the `pqcVerify` / `pqcKeyStatus` precompiles, the QCAI auditor.
- [OpenZeppelin Contracts](https://github.com/OpenZeppelin/openzeppelin-contracts) v5.4.0, [forge-std](https://github.com/foundry-rs/forge-std), [Foundry](https://getfoundry.sh).
- [`@noble/curves`](https://github.com/paulmillr/noble-curves), [viem](https://viem.sh), [wagmi](https://wagmi.sh), [TanStack Query](https://tanstack.com/query), [React](https://react.dev), [React Router](https://reactrouter.com), [Vite](https://vite.dev), [Tailwind CSS](https://tailwindcss.com), [Vitest](https://vitest.dev), [tsx](https://tsx.is).
- [RFC 9380](https://www.rfc-editor.org/rfc/rfc9380) Hashing to Elliptic Curves; [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) ML-DSA; [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) ML-KEM.

## Licence

[Apache-2.0](LICENSE)
