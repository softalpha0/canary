# AI usage

Canary was built by one developer (the owner, `softalpha0`) working with an AI coding agent. This file says plainly what the AI did, what the human did, and how the AI's output was checked.

## Tools

- **Claude Code** (Anthropic's coding agent), used in two places:
  - M0–M2 (22–23 Nov 2026): a Claude Code cloud session on this repository.
  - From 28 Nov 2026: Claude Code in the Claude desktop app, model **Claude Opus 5.5**, on the owner's machine.
- **QoreChain AI Smart Contract Auditor (QCAI)** for the two audit stages (`docs/AUDIT.md`).
- Every commit the AI helped write carries a `Co-Authored-By: Claude` trailer, so its share of the history is visible in `git log`.

## What the AI did

- Followed a written build plan (`docs/plan/`, including `AGENT_BRIEF.md` with hard rules on secrets, spikes and tests).
- Ran the spikes against testnet before writing product code, and recorded the exact commands, outputs and tx hashes (`docs/SPIKES.md`).
- Drafted the contracts (`CanaryRegistry`, `CoverPool`, `PQAuth`), the Foundry unit and invariant tests, the TypeScript scripts (canary derivation, Track B signing, deploy, seed, window helper) and the web app.
- Triaged the QCAI Stage 1 findings against the code and added regression tests (`docs/AUDIT.md`).
- Deployed to testnet, ran the browser walkthrough, and wrote the docs (threat model, decisions, deployments, this file, the README).

## What the human did

- Product idea and design: the canary as a public Q-Day tripwire, cover pools, post-quantum-only payouts.
- Every decision that changed the plan (`docs/DECISIONS.md`), for example skipping QoreX signing (D-001), waiving the MetaMask spike (D-008), auditing before the single deploy (D-010), starting fresh accounts (D-012).
- Sign-ins and anything outside the repo: faucet claims, the QCAI audit runs, the project page, the video, GitHub.
- Reviewed each milestone and chose what to push.

## Checks on AI output

- **Tests before wiring:** every contract function has unit tests; 7 invariants fuzzed at 256 runs × depth 50; 100% line coverage on `src/` at M1 (`docs/evidence/`). `forge test`: 107 passed.
- **No invented chain APIs:** every QoreChain package call, precompile and REST route was checked in the installed package's type declarations or docs, then proven on testnet (`docs/SPIKES.md`, "APIs used, and where each was verified").
- **Cross-checks between independent code paths:** the action digest built in TypeScript must equal the contract's `actionDigest` (a Foundry-exported test vector, checked in both `scripts/` and `app/`); the canary derivation is checked against the RFC 9380 test vectors and against the registry on-chain; deployed bytecode is compared with the build artifacts.
- **On-chain evidence for every claim:** tx hashes in `docs/DEPLOYMENTS.md` and `docs/SPIKES.md`.
- **Two-stage AI audit** (QCAI), with each finding mapped to a decision and a test.
- **Secrets:** the AI never asked for or printed a mnemonic or key; `.env` is git-ignored and staged changes were checked for secrets before each push.
- **Honest limits** are written down, not hidden: QoreX signing unproven, the MetaMask extension not yet exercised on chain 9800 (D-008, D-013), the QCAI audit is AI-assisted and not a professional audit.
