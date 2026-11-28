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

## Stage 2 — after fixes

- Date: _pending (M4)_
- PDF: _pending_

| # | Finding | Severity | Decision | Commit or test |
|---|---|---|---|---|
| | | | | |
