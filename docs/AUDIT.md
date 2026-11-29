# QCAI Audit

Canary runs QoreChain's AI audit in two stages, as the Post-Quantum dApp category requires (plan 07 §4). The owner runs each stage, since it needs their dashboard sign-in. The agent prepares the source and records every finding here.

- **Source audited:** [`contracts/flattened/Canary.flat.sol`](../contracts/flattened/Canary.flat.sol). It contains `CoverPool`, `CanaryRegistry`, `PQAuth`, the precompile interfaces and OpenZeppelin v5.4.0 `ReentrancyGuard`/`Math`, flattened into one file. `forge build --contracts flattened/Canary.flat.sol` compiles it.
- **Setting:** Blockchain **Ethereum (EVM/Solidity)**, the same for both stages (the FAQ requires this).
- **Quantum readiness:** the tool shows "Not scored" for EVM settings. That is expected. Canary's post-quantum protection is ML-DSA-87 authorisation through the `pqcVerify` precompile; see `PQAuth.sol`.

## How to run a stage (owner)

1. Go to https://dashboard.qorechain.io/audit (sidebar **Build → AI Audit**).
2. Blockchain: **Ethereum (EVM/Solidity)**. Name: `Canary — Stage 1` (or `Stage 2`).
3. Paste the whole of `contracts/flattened/Canary.flat.sol`. Click **Run Security Audit** and confirm.
4. **Export PDF** and save it as `docs/audit/2026-MM-DD-stage1.pdf` (or `stage2`). Commit it, or send it to the agent.

The first audit each UTC day is free, so run the two stages on different days.

## Stage 1 — first complete contracts

- Date: 2026-11-28 (report generated 15:14:58)
- Commit audited: `3959f65` (`contracts/src` and `contracts/flattened/Canary.flat.sol` are unchanged since)
- PDF: [`audit/2026-11-28-stage1.pdf`](audit/2026-11-28-stage1.pdf)
- Result: score **72/100**, risk **MEDIUM**, 6 findings, quantum readiness "not scored" (expected for the EVM setting)

Every finding was checked against the source. None is a real defect: each describes a protection the code already has. No contract change was needed; each outcome is pinned by a test so a regression would fail `forge test`.

| # | Finding | Severity | Decision | Evidence |
|---|---|---|---|---|
| 1.1 | Potential reentrancy in `executeWithdraw` | HIGH | **False positive.** `executeWithdraw` is `nonReentrant` and follows checks-effects-interactions: the request is closed and `lockedShares`, `sharesOf`, `totalShares` are updated before `_send`. | `CoverPool.sol` `executeWithdraw`; `test_reentrancy_executeWithdraw_blocked`, `test_reentrancy_claimPayout_blocked` |
| 1.2 | Missing access control on `setPremiumRate`, `setPaused` | MEDIUM | **False positive (by design).** Access control is the admin's ML-DSA-87 signature: both call `_authorize(…, admin, …)`, which verifies it with `pqcVerify` and consumes the admin's nonce. `msg.sender` is deliberately not trusted, because after Q-Day an ECDSA key can be forged. | `test_admin_setRate_needsAdminSignature`, `test_admin_nonAdminSignature_fails`, `test_admin_rateAboveMax_reverts` |
| 1.3 | Potential overflow in `quotePremium` | MEDIUM | **False positive.** `Math.mulDiv` computes with a 512-bit intermediate; `premiumRateBps ≤ maxRateBps ≤ 10,000` and `duration ≤ maxDuration` (uint64) keep `rate × duration` far below 2²⁵⁶; `buyCover` bounds cover at uint128. Solidity 0.8 checked arithmetic covers the rest. | `testFuzz_audit_quotePremium_noOverflowAtBounds` (new, 256 runs over all uint128 covers and allowed durations), `testFuzz_quotePremium_ceil` |
| 1.4 | Unchecked return values in `_send` | LOW | **False positive.** `_send` checks the call result and reverts with `TransferFailed()`. | `test_claimPayout_failedTransfer_reverts` and the `TransferFailed` cases in the reentrancy tests |
| 1.5 | Potential front-running in `claimPayout` | MEDIUM | **False positive.** The owner's signature binds `policyId` and `recipient` (paramsHash), plus nonce and deadline. A front-runner who copies it can't change the recipient; resubmitting it unchanged only pays the owner's chosen recipient. | `test_audit_claimPayout_frontRunCannotRedirect` (new), `test_executeWithdraw_recipientIsBoundBySignature`, `invariant_noReplay` |
| 1.6 | Unbounded loop in policy processing | LOW | **False positive.** No contract function loops over `policies` (or `requests`); every action touches one id. The arrays are only read by id through public getters. The web app reads them off-chain. | `CoverPool.sol` (no loops); gas snapshot `.gas-snapshot` |

Test run after triage: `forge test` → 107 passed, 0 failed (2026-11-28).

## Stage 2 — the deployed code

- Date: 2026-11-29 (report generated 01:41:55 local, 00:41 UTC; a different UTC day from Stage 1)
- Code audited: the same `contracts/flattened/Canary.flat.sol` (commit `3959f65`). This is exactly the code deployed on testnet: Stage 1 needed no contract change, and `pnpm verify:bytecode` matches every deployed contract to it (`DEPLOYMENTS.md`).
- PDF: [`audit/2026-11-29-stage2.pdf`](audit/2026-11-29-stage2.pdf)
- Result: score **85/100** (Stage 1: 72), risk **MEDIUM**, 3 findings, all on `CanaryRegistry`; quantum readiness "not scored" (expected for the EVM setting)

| # | Finding | Severity | Decision | Evidence |
|---|---|---|---|---|
| 2.1 | Potential replay attack via signature reuse in `breakDigest(id, reporter)` | HIGH | **False positive.** The break digest binds `Canary.break.v1`, chain ID, the registry address, the canary id **and the reporter**. A proof can't be replayed on another chain, registry or canary, and a copied proof can't redirect the bounty to someone else. A canary dies once; a second report reverts `AlreadyDead`. Anyone may be the reporter by design: whoever can sign for the canary has proven the break. | `test_reportBreak_signatureForAnotherReporter_reverts`, `test_reportBreak_signatureForAnotherCanaryId_reverts`, `test_reportBreak_proofFromOtherChain_reverts`, `test_breakDigest_changesWithChainId`, `test_reportBreak_secondReport_revertsAlreadyDead`, `test_breakDigest_matchesSpec` |
| 2.2 | No admin or ownership controls; no pause or upgrade path | MEDIUM | **Accepted, by design.** The trigger must be trustless: an admin able to pause, upgrade or mark canaries dead could fake a Q-Day (stealing from LPs) or suppress a real one (stealing from buyers). So the registry is immutable, holds no funds, and only a valid canary signature changes it (threat model T1). Operational controls live in `CoverPool`, where the admin can only pause *new* cover and set a capped rate, both authorised by the admin's ML-DSA-87 signature (T12). | `test_reportBreak_anyoneCanSubmit`, `test_reportBreak_wrongSigner_reverts`; `CoverPool` `test_admin_*` |
| 2.3 | Unbounded loop in `constructor(Canary[] initial)` | LOW | **Accepted.** The loop runs once at deployment over a deployer-supplied list (two canaries here); an oversized list would only make that deploy itself fail. No function loops at runtime, so there is no DoS on users. | `test_constructor_storesCanaries`, `test_constructor_rejectsEmpty`, `test_constructor_rejectsZeroAddress`, `test_constructor_rejectsDeadOrReported` |

No contract change was needed after Stage 2 either. Across both stages, all 9 findings were checked against the code; none was a real defect, and each outcome is pinned by a test.
