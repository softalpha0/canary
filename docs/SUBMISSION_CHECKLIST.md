# Submission checklist — Canary (Post-Quantum dApp)

The pre-judging checklist from `plan/09_SUBMISSION.md`, each item with where to check it. Status as of 2026-11-30 (re-verified: tests, build, on-chain bytecode and canary, links).

**Links:** [project page](https://build.qorechain.io/p/canary-2) · [demo video (2:01)](https://youtu.be/_ZX57y_zcz4) · [live app](https://canary-ashen.vercel.app) · [repository](https://github.com/softalpha0/canary)

| | Requirement | Evidence |
|---|---|---|
| ✅ | Project on build.qorechain.io, category Post-Quantum dApp, team size 1 | https://build.qorechain.io/p/canary-2 |
| ⏳ | Owner fully registered on build.qorechain.io: GitHub, X, QoreX testnet address (plan 09) | owner to confirm on the profile page |
| ✅ | Public GitHub repo with LICENSE (Apache-2.0) | GitHub detects Apache-2.0; [`LICENSE`](../LICENSE) |
| ✅ | Commits made during the hackathon, spread over the days | `git log` (22, 23, 28, 29 Nov onwards; every AI-assisted commit has a `Co-Authored-By: Claude` trailer) |
| ✅ | README per the outline | [`README.md`](../README.md) |
| ✅ | Cover image, 16:9, ≥ 1200×675 | [`cover.png`](cover.png) (1200×675) |
| ✅ | Demo video ≤ 3:00, linked on the project page and in the README | https://youtu.be/_ZX57y_zcz4 (2:01, v2 with QoreSeal notes and QoreX signing; every step a real testnet tx; how it was made: [`VIDEO_SCRIPT.md`](VIDEO_SCRIPT.md)) |
| ✅ | `qor1…` testnet addresses on the project page | the four demo accounts ([`DEPLOYMENTS.md`](DEPLOYMENTS.md)) |
| ✅ | Kits Verified: `@qorechain/sdk`, `@qorechain/pqc`, `@qorechain/qoresign` (+ `@qorechain/qoreseal`) | project page: VERIFIED (press Check again after adding QoreSeal) |
| ✅ | Network features Verified: EVM window (incl. scoped), hybrid ML-DSA-87 txs, PQC key registration with proof | project page: all three VERIFIED |
| ✅ | Declared by hand: Solidity PQC signature check, Solidity PQC key status | [`PQAuth.sol`](../contracts/src/lib/PQAuth.sol) `verify` / `ownerKey` |
| ✅ | Category requirement: scoped EVM window | [`scripts/window.ts`](../scripts/window.ts), app Setup page; window txs in `DEPLOYMENTS.md`; non-target refused in [`SPIKES.md`](SPIKES.md) S2 |
| ✅ | Category requirement: `pqcVerify` | [`PQAuth.sol`](../contracts/src/lib/PQAuth.sol); ML-DSA-signed claims and withdrawals on testnet (`DEPLOYMENTS.md`, app `/activity`) |
| ✅ | Category requirement: two-stage QCAI audit | [`AUDIT.md`](AUDIT.md); [Stage 1](audit/2026-11-28-stage1.pdf) 72/100 · [Stage 2](audit/2026-11-29-stage2.pdf) 85/100; 9 findings, each mapped to a test |
| ✅ | Category requirement: Foundry tests | [`contracts/test/`](../contracts/test): 113 tests incl. 7 invariants (256 × 50); 100% line/branch/function coverage on the deployed code ([`evidence/coverage-2026-11-30.txt`](evidence/coverage-2026-11-30.txt)) |
| ✅ | `docs/THREAT_MODEL.md` | [`THREAT_MODEL.md`](THREAT_MODEL.md): 16 threats, each mitigation linked to a test |
| ✅ | `AI_USAGE.md` and the AI-native option ticked | [`AI_USAGE.md`](../AI_USAGE.md); project page: AI-Native VERIFIED |
| ✅ | Every library, kit and template credited | README → Credits |

## Milestones (plan 08)

| Milestone | Status | Evidence |
|---|---|---|
| M0 Setup and spikes | ✅ | `SPIKES.md` S1–S5; D-001, D-008 |
| M1 Contracts | ✅ | `evidence/m1-*`; `forge test` 113 passed (re-run 2026-11-30) |
| M2 Scripts, deploy, audit stage 1 | ✅ | `DEPLOYMENTS.md`; `verify:bytecode` MATCH; `canary:verify` ALL PASS |
| M3 Web app | ✅ | `docs/screenshots/01–05`; live app; MetaMask tx (D-014) |
| M4 Audit fixes, stage 2, E2E | ✅ | `AUDIT.md`; `spike-logs/m4-e2e.log` ALL PASS |
| M5 Polish and P1 | ✅ | dialog fix, 768 px and accessibility checks (D-013); P1 `/activity` feed (`screenshots/08`); Playwright run = the demo recorder |
| M6 Docs and assets | ✅ | README, threat model, AI usage, cover, video script, project page text |
| M7 Video, tester, final deploy | ✅ / ⏳ | video ✅, fresh test pool ✅, project page ✅; outside tester optional |
| M8 Buffer and submit | ⏳ | final "Check again" on 2 Dec; no contract changes |

P1 extras built: `/activity` feed; **QoreX in-browser signing** (QoreX-mode test pool, D-015); **QoreSeal sealed policy notes** (ML-KEM-1024 via the KEM registry, D-016).
