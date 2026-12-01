# Decisions

Changes to, or clarifications of, the plan in `docs/plan/`, with reasons (AGENT_BRIEF §1.3). Items marked **ASK** need the owner's answer.

## D-001 — `msgMode` = `MODE_RAW` (final) · 2026-11-22

- **Decision:** deploy both pools with `msgMode = MODE_RAW` (0): `pqcVerify` gets the raw 32-byte action digest, signed with Track B (`scripts/pq-sign.ts`, key from the owner's mnemonic).
- **Evidence:** S3 Track B PASS, by `eth_call` and in a real tx (`PQProbe.probe`, `0x45cbdf4f…85e6`).
- S3 Track A (QoreX) was not settled; the owner skipped it (SPIKES.md S3). Per plan 02, the app shows the "Sign with the Canary CLI" step. `MODE_QOREX` stays in `PQAuth` for completeness, but no pool deploys with it unless Track A is proven later.

## D-002 — Accounts created with the SDK, not `qorechaind keys add` · 2026-11-22

- The plan's example uses `qorechaind keys add <name> --key-type eth_secp256k1 --coin-type 60`. I generated the four accounts with `@qorechain/sdk` `deriveUnifiedAccount(mnemonic)` instead. That gives the same key type (eth_secp256k1, HD path `m/44'/60'/0'/0/0`), and the plan already names the SDK as the preferred registration route ("SDK (preferred, matches Track B)").
- Why: the mnemonic is the single secret. It derives the EVM key (MetaMask import), the native signer and the canonical ML-DSA-87 key used by both registration and Track B signing. Nothing is spread across a CLI keyring and `.dilithium` files.
- `qorechaind` is not needed for registration or windows (`MsgRegisterPQCKeyV2` and `MsgOpenEVMWindow` are both sent through `EthNativeSigner`). It stays an optional fallback; the testnet binary v3.2.8 is published at `download.qore.host`.
- Not a scope change. Recorded for transparency.

## D-003 — No `dotenv` dependency · 2026-11-22

Scripts load `.env` with Node's built-in `process.loadEnvFile` (Node ≥ 20.12), so no dependency is added outside the plan (AGENT_BRIEF §4).

## D-004 — Gas for PQ-authorised calls; set limits from estimates · 2026-11-22 (updated after S2)

- Plan 03 estimated ~250–350k gas per authorised call. **Measured (S2):** a PQ-authorised call with a 4,627-byte signature (`PQProbe.probe`) needs **~235k gas**, and in-contract `pqcKeyStatus` + `pqcVerify` cost ~154k. Within the plan's range.
- **New fact:** the chain charges `gasUsed ≥ 50% of the gas limit` (every S2 receipt: exactly 0.500 × limit). A flat 600k limit (plan 06 §5) would cost 300k gas, more than needed. Decision: scripts and the app set `gas = eth_estimateGas × 1.25`, with a fixed fallback only if estimation fails. Plan 05 warns that estimation can fail; on this RPC it worked for every call in S2.
- Cost: about 0.03–0.04 QOR per authorised call. No design change.

## D-007 — Primary deploy route: viem · 2026-11-22

Both routes deployed successfully in S2. But `forge script` executes the script locally before broadcasting, and local EVMs lack the `0x…0a02` precompile that the CoverPool constructor calls, so it would revert there. Canary deploys with `scripts/deploy.ts` (viem + Foundry artifacts + runtime-code check), as plan 05 §Deploying allows. `forge script` stays available through `scripts/forge-script.ts` for contracts that don't touch the precompiles.

## D-005 — Spike contracts live in `contracts/test/spikes/` · 2026-11-22

`Counter` and `PQProbe` are throwaway S2 contracts. Keeping them out of `src/` keeps the M1 coverage target (≥ 90% lines on `src/`) about the real contracts.

## D-006 — One-time author rewrite of the first 3 commits (owner-approved) · 2026-11-22

- AGENT_BRIEF §1.5 says never rewrite pushed history. The owner explicitly asked for this one exception: the first three commits (`f439e22`, `1248fc0`, `e6f8681`) were authored as "Claude" only, and the owner wants to be the author with Claude as co-author.
- Done with `git filter-branch --env-filter` changing only author/committer name and email. **Commit dates, messages, trees and order are unchanged**, so the hackathon's "commits made during the event" check is unaffected. Follow-up the same day: the owner corrected the author email to the one on their GitHub account, so the commits were rewritten once more the same way (email only). Final hashes: `c750c76`, `435b8c9`, `a731739`, `b89aee9`.
- From now on every commit is authored by the owner (`softalpha0`) with a `Co-Authored-By: Claude` trailer. No further history rewrites.

## D-008 — S4 MetaMask run waived by owner; M0 closed · 2026-11-22

- M0 acceptance requires S4 ("MetaMask tx … inside a scoped window"). The owner chose to skip the MetaMask run and move to M1.
- Recorded instead: the same EIP-1559 tx sent from deployer's key with viem inside the scoped window, receipt parsed by viem (SPIKES.md S4, tx `0xa2db35a1…e5d4`). MetaMask did connect to chain 9800.
- Residual risk: MetaMask signing and sending on 9800 is untested until M3. If it fails there, the app falls back to showing a script command (the same pattern as Track B).

## D-009 — Small additions to the contract spec · 2026-11-22 (M1)

None changes behaviour the plan defines. They make failures explicit:

- **Implicit nonce.** Authorised functions take no `nonce` argument (as specified); the pool signs over `nonces[owner]`. A replayed signature therefore fails as `PQBadSignature` (the nonce moved on), not `BadNonce`. `BadNonce(expected)` is exercised in the explicit-nonce `PQAuthHarness` (`PQAuth.t.sol`). Replay is covered by unit tests and by invariant 5 (`invariant_noReplay`, 256 × 50).
- **Extra errors:** `ZeroAmount` (zero cover/shares, cover > uint128, deposit that mints 0 shares), `ZeroAddress` (zero registry/admin/recipient), `UnknownId` (out-of-range request/policy id), `BadConfig` (constructor bounds: minDuration > 0, min ≤ max, bps ≤ 10,000, rate ≤ maxRate, mode ≤ 1, minDeposit > 0, canaryId < registry.count()). `PQAuth` adds `PQBadPubkeyLength` (pubkey ≠ 2,592 bytes; the plan asks for the check but names no error) and `PQBadMode`. `CanaryRegistry` adds `InvalidCanary(index)` and `NoCanaries` for constructor validation.
- **Extra views:** `CanaryRegistry.getCanary(id)` (full struct incl. strings, for the app), `CoverPool.totalAssets()` / `isDead()`, and public action constants (`CLAIM_PAYOUT()` etc.) so scripts read them from the contract.
- **Settled pools:** `expire()` reverts `AlreadySettled` after settlement (activeCover is already 0; subtracting again would underflow).
- **Not yet done:** plan 07's "real canary address == derived constant" test needs the M2 derivation script (`derive-canary.ts`); it lands in M2.

## D-010 — QCAI Stage 1 before the testnet deploy (owner's choice) · 2026-11-23

- Plan 08 orders M2 as: deploy, seed, then QCAI Stage 1. The owner wants the contracts deployed **once**, so Stage 1 runs first, on `contracts/flattened/Canary.flat.sol` at commit `3959f65`. Findings are fixed, and then `pnpm deploy:testnet` deploys the fixed code (rehearsed on a local fork: `docs/spike-logs/m2-deploy-dryrun.log`).
- Stage 2 (M4) still audits the fixed code, so the two-stage requirement is unchanged.
- Not affected: the test canary dies in the M4 E2E run, and a dead canary stays dead. Plan M7 already redeploys only the **test** registry and pool for the video. The real canary pool keeps its single deployment.

## D-011 — Web app (M3) details · 2026-11-28

- **Track B only in the app.** Pools run `MODE_RAW` (D-001), so `PQAuthorizeButton` always shows the "Sign with the Canary CLI" modal (`pnpm pq:sign`), validates the 4,627-byte signature, pre-checks it with a `pqcVerify` eth_call, then sends. There is no QoreX signing path (plan 08 cut order #2).
- **/setup steps 2–3 (QoreX) are amber, not red,** while msgMode is RAW: QoreX isn't needed to sign. They stay live so Track A can be switched on later.
- **No Multicall3.** It isn't verified on chain 9800, so reads are plain eth_calls (≈ 20 per 5 s poll on a pool page).
- **Generated files are committed** (`app/src/generated/`: ABIs, deployment, canary, demo accounts; public data only) so the app builds on hosts without Foundry. `pnpm --filter app sync` refreshes them; `prebuild` runs it.
- **Local UI rig** (`scripts/dev/local-chain.ts`, `pnpm --filter app dev:local`): deploys the real contracts to anvil with the precompile mocks etched at 0x…0a01/0a02. Used on 2026-11-28 to click through buy cover → kill → banner (< 5 s) → signed claim → paid, deposit → signed request, and the refusal paths (short signature, wrong signature, expired deadline). Not testnet evidence: M3's screenshots still need the testnet deploy and MetaMask (D-008).
- Bundle is ~3.3 MB (700 kB gzip), mostly `@qorechain/sdk`. Acceptable for the demo; code-splitting is a polish item.

## D-012 — New demo accounts (M0 accounts' keys lost) · 2026-11-28

- M0–M2 ran in a cloud sandbox (`/home/user/canary`). Its `.env` (the 4 mnemonics and the test canary key) was never committed, by design, and the sandbox is gone. Nothing had been deployed with those accounts.
- Owner chose to start fresh on their own machine: `pnpm accounts create` + `pnpm canary:gen-test` (secrets written to the local `.env` only, never printed), one faucet claim (100 QOR) into the new deployer under the owner's usual faucet sign-in, then key registration with proof and hybrid-signed funding. All txs in `DEPLOYMENTS.md`.
- The M0 spike evidence (S1–S5) is unaffected: those txs are on chain and recorded in `SPIKES.md`. The old addresses are kept in `DEPLOYMENTS.md` as retired.
- Lesson: the owner keeps an offline backup of `.env` (password manager), since losing it loses the accounts.

## D-013 — M3 walkthrough without the MetaMask extension; REST proxy fix · 2026-11-28

- **Wallet stand-in.** The owner asked the agent to run the M3 walkthrough. The agent's browser has no MetaMask, so `scripts/dev/signer-proxy.ts` (dev only, bound to 127.0.0.1) plays the EIP-1193 wallet: it signs buyer1's EVM txs with the key from `.env` and relays them to the testnet RPC; the page only sees the address and tx hashes. Its `/pq-sign` endpoint runs the same code as `pnpm pq:sign`, standing in for the user pasting the CLI output. Everything else is the real app against the real chain (all hashes in `DEPLOYMENTS.md`).
- **Still untested:** the MetaMask extension itself on chain 9800 (D-008). The outside tester (M7) uses MetaMask.
- **Bug found and fixed:** the QoreChain REST API (`api-testnet.qore.host`) sends no CORS headers (checked: only the EVM RPC returns `access-control-allow-origin`), so browsers couldn't read window status and Setup step 5 stayed on "Checking…". The app now reaches REST through its own origin at `/qore-rest`: Vite proxy in dev and preview, and `app/vercel.json` rewrites when hosted on Vercel. A host without rewrites (GitHub Pages) would need `VITE_REST_URL` pointing at a CORS-enabled REST endpoint.
- Known polish item: when a signed action removes its own button (e.g. the last request becomes Closed), the signing dialog closes as soon as the tx confirms, so its "Done" line isn't seen; the row/page shows the new state instead.
- Fixed 2026-11-28 (M5): the dialog now lives in an app-level provider and stays open with "Done" (`docs/screenshots/07-sign-dialog-done.jpg`, signed `requestWithdraw` on the real pool, tx `0x85c86787085b37149ff0699999e494740ac9f1104982f6356c21d097974e394f`). M5 checks: no horizontal overflow at 768 px; every control on `/`, `/pool/1`, `/setup`, `/canary/0`, `/policies` has an accessible name; one `h1` per page (empty states fixed); no console errors on the live site.

## D-014 — MetaMask on chain 9800 confirmed · 2026-11-28

Closes the residual risk in D-008 / D-013. The owner imported buyer1 into the MetaMask extension, connected it to the live app (https://canary-ashen.vercel.app), saw Setup checks 1, 4 and 5 green, and sent a deposit of 0.1 QOR into the test pool from MetaMask: tx `0x531c0bb03dd720496e5277891f00f2b446996fc76508ee6e9d3abb05b3f529dc`, block 10927318, status success. MetaMask signs and sends EIP-1559 txs on chain 9800 inside a scoped window, and the app's gas and fee settings are accepted.

## D-015 — QoreX signing (Track A) proven; a QoreX-mode test pool · 2026-11-29

- SPIKE S3 Track A passed (SPIKES.md): QoreX `signArbitrary` signs `"qorechain-msg-v1|qorechain-diana|" ‖ data`, and with `data` = the digest as a lowercase `0x`-hex string that is exactly what `PQAuth` verifies in `MODE_QOREX` (already in the audited code, unit-tested).
- Owner's choice: add in-browser signing. **No contract code changes**: a fresh test registry + pool is deployed from the same audited source with `msgMode = 1` (bytecode checked against the build; `msgMode` is a constructor argument). The real canary pool keeps `MODE_RAW` (D-010).
- **Confirmed end to end on 2026-11-29:** a QoreX-signed `requestWithdraw` from the live app, submitted by MetaMask, accepted on-chain (`DEPLOYMENTS.md`, tx `0x541115bc…ee48`). Also fixed on the way: the app now binds the EVM wallet to MetaMask by its EIP-6963 id, because QoreX also exposes `window.ethereum` and took over the generic connection when it connected.
- App: each pool's `msgMode` is read from the contract. QoreX-mode pools offer "Sign with QoreX" (owner = the QoreX account, the EVM wallet only submits and pays gas: the design in plan 02, "QoreX holds the owner's PQ key, MetaMask submits"). The CLI stays available: `pq:sign --mode qorex` signs the same prefixed message.

## D-016 — QoreSeal sealed policy notes (P1) · 2026-11-29

- Owner's choice after reading the kit's API (`@qorechain/qoreseal` 0.1.0, ML-KEM-1024 / FIPS 203): build the P1 sealed notes. **No contract change**: `CoverPool.buyCover` already stores a `noteHash`.
- Keys: each demo account derives its QoreSeal keys from its mnemonic (`deriveSealKeys`) and publishes the ML-KEM-1024 key in the chain's KEM registry (`pnpm seal:register`, `msg.pqc.registerKemKey`, hybrid-signed). buyer1 and lp1 registered.
- Sealing happens **in the browser** with only public data: the app fetches the owner's registered key and seals the note in ML-KEM-only mode (purpose `canary-policy-note`). Only `keccak256(envelope)` goes on-chain. The envelope is kept in the browser and shown on My cover; the owner opens it with `pnpm seal:open` (key from `.env`).
- Limits, as the kit itself states: pending external review before 1.0; the envelope isn't stored on-chain, only bound to the policy by its hash; QoreX doesn't expose QoreSeal decryption, so opening is CLI-only for now.

## D-017 — `main` is the default branch · 2026-12-01

- The owner asked for a `main` branch as the repository default. `main` was created from `165ccce` (identical to the work branch), and the owner switched the default in GitHub settings, since settings writes are not permitted from the agent's session.
- From now on every commit lands on both `main` and `claude/canary-post-quantum-dapp-xixqjv`, which stay identical. History is unchanged (no rewrite).
