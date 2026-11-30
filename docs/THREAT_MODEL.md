# Threat model

Canary is a testnet demonstration, not insurance. This document matches the deployed code (`contracts/src`, commit `3959f65`, deployed 2026-11-28; see `DEPLOYMENTS.md`). Every mitigation links to the test that pins it. Run them with `cd contracts && forge test` (113 tests, 7 invariants at 256 runs × depth 50).

## What we protect

| Asset | Where |
|---|---|
| LP capital and premiums | `CoverPool` balance (native QOR) |
| Policyholders' right to be paid after the trigger | `policies[]`, `activeCover` |
| The integrity of the trigger | `CanaryRegistry` |
| Users' post-quantum keys | QoreChain key registry (public key); the secret key stays with the user. Demo accounts: `.env` on the owner's machine (Track B), never committed |

## Actors

- **Quantum-capable attacker:** can forge ECDSA (secp256k1) signatures for any exposed public key. Cannot forge ML-DSA-87.
- **Classical attacker:** has stolen some users' ECDSA keys, front-runs transactions, sends arbitrary calldata.
- **Malicious LP:** tries to exit before paying claims.
- **Malicious buyer:** tries to claim twice, claim without eligibility, or claim someone else's policy.
- **Admin:** honest, but its classical key may be compromised.

## Trust assumptions

1. **Nobody knows the discrete log of the canary point.** It is `hash_to_curve("QoreChain Canary 2026 #1")` on secp256k1 (RFC 9380, `secp256k1_XMD:SHA-256_SSWU_RO_`, DST `CANARY-V1-QORECHAIN_XMD:SHA-256_SSWU_RO_`). Anyone can re-derive it: `pnpm canary:verify` (passes the RFC 9380 J.8.1 vectors, then compares with the registry by `eth_call`) or the app's "Re-derive in my browser" button. Pinned on-chain by `test_realCanary_equalsDerivedAddress`.
2. **ML-DSA-87 is secure** against quantum and classical attackers (FIPS 204).
3. **QoreChain's `pqcVerify` (0x…0a01) and `pqcKeyStatus` (0x…0a02)** behave as documented, and the key registry binds each account to one ML-DSA key with proof of possession. Checked on testnet in `SPIKES.md` S1–S3.
4. **The test canary's key is known to the team.** It proves nothing about Q-Day and exists only for demos. It has its own pool (#1) and is labelled TEST in the registry (`isTest`), the app and the docs.

## Threats and mitigations

| # | Threat | Mitigation | Tests |
|---|---|---|---|
| T1 | Fake trigger: someone kills the real canary without breaking ECDSA | `reportBreak` accepts only an `ecrecover` signature by the canary's own address over `breakDigest`. There is no admin and no other way to mark a canary dead. | `test_reportBreak_wrongSigner_reverts`, `test_reportBreak_zeroSignature_reverts`, `test_reportBreak_malformedV_reverts`; `pnpm demo:try-real` on testnet |
| T2 | Post-Q-Day theft: an attacker with broken ECDSA keys sends withdraw or claim txs | Authority comes only from the owner's ML-DSA-87 signature, checked on-chain by `pqcVerify` (`PQAuth.authorize`). `msg.sender` is never trusted; it only pays gas. | `test_requestWithdraw_needsOwnersSignature`, `test_claimPayout_onlyPolicyOwnersKey`, `test_cannotTouchAnotherOwnersRequest`, `test_signatureByAnotherKey_fails` |
| T3 | Signature replay across actions, pools, chains or time | The digest binds `Canary.v1`, chain ID, contract, action, owner, nonce, deadline and params; the nonce is consumed before any transfer. | `test_digestChangesWithEveryField`, `test_signatureForOtherContract_fails`, `test_signatureOnOtherChain_fails`, `test_replaySameNonce_revertsBadNonce`, `test_replayWithNextNonce_revertsBadSignature`, `test_claimPayout_replayOfSameSignature_reverts`, `test_expiredDeadline_reverts`, `invariant_noReplay` |
| T4 | Claim or withdrawal redirected by a front-runner who copies a signed tx | The recipient is inside the signed params; a copied signature with another recipient fails, and resubmitting it unchanged pays the owner's recipient. | `test_claimPayout_cannotBeRedirected`, `test_audit_claimPayout_frontRunCannotRedirect`, `test_executeWithdraw_recipientIsBoundBySignature` |
| T5 | Bounty theft by copying the break proof | The reporter address is inside `breakDigest`, along with chain ID, registry and canary id. | `test_reportBreak_signatureForAnotherReporter_reverts`, `test_reportBreak_signatureForAnotherCanaryId_reverts`, `test_reportBreak_proofFromOtherChain_reverts` |
| T6 | LP front-runs a visible break to escape before paying claims | Withdrawals are request → cooldown → execute; locked shares stay exposed; after death LPs redeem only `netAssets` (assets minus outstanding cover). | `test_frontRunning_deathDuringCooldown_lpGetsOnlyNetAssets`, `test_executeWithdraw_beforeCooldown_reverts`, `test_executeWithdraw_limitedByFreeCapital` |
| T7 | Insolvency: more cover sold than the pool can pay | Fully collateralised: `activeCover + cover ≤ balance` at purchase; withdrawals and the bounty come only from `freeAssets`. | `invariant_solvency`, `invariant_noLeaks`, `test_capacity_upToFreeCapital_thenOneWeiMoreReverts`, `test_bounty_limitedToFreeAssets` |
| T8 | Share inflation attack on the first deposit | Virtual shares/assets offset (1e3 / 1) and a minimum deposit. | `test_deposit_inflationAttack_victimSharesStayFair`, `test_deposit_zeroSharesRefused`, `invariant_shares` |
| T9 | Reentrancy on payouts | `nonReentrant` on every function that sends value; state updated before sending. | `test_reentrancy_executeWithdraw_blocked`, `test_reentrancy_claimPayout_blocked` (QCAI finding 1.1) |
| T10 | Inactive precompile returns empty data and is read as "valid" | Low-level `staticcall` with return-length checks; fail closed with `PQPrecompileUnavailable`. Seen live: an inactive precompile returns success with empty data (SPIKES S3). | `test_absentPrecompiles_failClosed`, `test_absentVerifyOnly_failsClosed`, `test_failClosed_everyAuthorisedFunctionReverts`, `test_failClosed_depositAndBuyRefuseWithoutPrecompile` |
| T11 | Weak key binding: a key without proof of possession, or not ML-DSA-87 | Require `registered`, `possessionProven`, `algorithmId == 1` and a 2,592-byte key, at deposit, purchase and every authorisation. | `test_keyNotRegistered_reverts`, `test_keyNotProven_reverts`, `test_wrongAlgorithm_reverts`, `test_wrongPubkeyLength_reverts`, `test_deposit_refusesReceiverWithoutProvenKey`, `test_buyCover_ownerNeedsProvenKey` |
| T12 | Admin abuse or a stolen admin ECDSA key | The admin can only pause new cover and set a rate capped at `maxRateBps`; both need the admin's ML-DSA signature; no access to funds or policies. | `test_admin_setRate_needsAdminSignature`, `test_admin_nonAdminSignature_fails`, `test_admin_rateAboveMax_reverts`, `test_admin_pause_blocksBuyCoverOnly` (QCAI finding 1.2) |
| T13 | Liabilities stuck forever after death | Claim window, then anyone calls `finalizeAfterClaimWindow` to release unclaimed cover to LPs. | `test_finalize_beforeWindow_reverts_thenReleases`, `test_claimPayout_afterWindow_reverts`, `invariant_afterDeath` |
| T14 | Double claim, or claim without eligibility | A policy pays once; it must have been active at the death time (`start ≤ deadAt < expiry`) and not released. | `test_claimPayout_doubleClaim_reverts`, `test_claimPayout_policyExpiredBeforeDeath_notEligible`, `test_claimPayout_whileAlive_reverts`, `invariant_policiesOnceOnly` |
| T15 | Leaked demo secrets | `.env` is git-ignored (`.gitignore` before the first commit); scripts never print secrets; demo accounts hold only test QOR; the browser app never asks for a mnemonic or key. | Manual check before each push (`git diff --cached` for mnemonics and keys) |
| T16 | Window abuse: a broad window lets a compromised wallet call anything | Users open windows scoped to Canary's three contracts (`pnpm window open-scoped`); the app's Setup page and top bar show the scope and flag a window with the wrong targets. | SPIKES S2 (non-target refused on testnet); window txs in `DEPLOYMENTS.md` |

**T14 Harvest now, decrypt later on policy notes:** notes are sealed with QoreSeal (ML-KEM-1024, FIPS 203) to the owner's key in the chain's KEM registry; only `keccak256(envelope)` is on-chain as `noteHash` (`test_buyCover_storesNoteHash`; app `seal.test.ts` round trip; testnet evidence in `DEPLOYMENTS.md`, D-016). The kit is pending external review before 1.0.

## Audit

QCAI Stage 1 (2026-11-28, 72/100) reported 6 findings and Stage 2 on the deployed code (2026-11-29, 85/100) reported 3; all were checked against the code and mapped to tests in `AUDIT.md`. No contract change was needed.

## Out of scope and known limits

- **Parametric, not indemnity:** payouts don't depend on actual losses.
- **A quantum attacker might not report.** Someone who breaks ECDSA could keep quiet and steal from exposed wallets instead. The bounty is an incentive, not a guarantee. Canary detects a break only if it is reported.
- **Other ways ECDSA can fail** (a bad random number generator, side channels) don't trigger the canary; only solving the discrete log of this specific point does.
- **One curve.** The canary covers secp256k1 only. Ed25519 and others would need their own canaries.
- **Signing paths.** On the QoreX-mode test pool, QoreX signs in the browser (`signArbitrary`, SPIKES S3 Track A, D-015). The real pool (RAW mode, deployed before that was proven) and the demo accounts use the Canary CLI with the owner's key in `.env` (Track B, D-001). Real users of a RAW-mode pool would need a wallet that signs raw digests.
- **Testnet only.** The precompiles are inactive on mainnet today, so the contracts fail closed there.
- **The QCAI audit is an AI-assisted review, not a professional audit.**
