# Demo video — script and shot list (target 2:45, hard limit 3:00)

Adapted from `plan/09_SUBMISSION.md` to the final app. Record on 1 Dec, after a **fresh test registry + pool** is deployed (the current test canary died in the E2E run).

## Before recording (checklist)

- [x] Fresh test registry + test pool deployed (28 Nov, `0xB227…2CEA6`), seeded with 10 QOR by deployer.
- [ ] Live app (Vercel) shows the test canary ALIVE, or run locally with `pnpm --filter app dev`.
- [ ] buyer1 and reporter have scoped windows (`pnpm window status --account buyer1`, same for reporter); open them if not.
- [ ] Wallet in the browser is **buyer1** (`0x8617…594c`) on QoreChain Testnet. Setup page: checks 1, 4, 5 green.
- [ ] Two terminals ready in the repo: one for `pnpm pq:sign …`, one for `pnpm demo:kill`.
- [ ] Screen 1920×1080, browser zoom 110%, bookmarks bar hidden, other extensions hidden, notifications off. No `.env` on screen, ever.
- [ ] Tabs open in order: `/`, `/canary/0`, `/pool/1`, `/setup`, `/policies`, README on GitHub, `docs/audit/` on GitHub.

## Shots

| Time | Screen | Action | Voice-over (short) |
|---|---|---|---|
| 0:00–0:15 | `/` home | Hover the two canary cards: real canary **ALIVE**, test canary **TEST** | "Bitcoin and Ethereum keys break on Q-Day. Nobody knows when. Canary is the tripwire, and the cover." |
| 0:15–0:45 | `/canary/0` | Scroll to "Verify this canary yourself". Click **Re-derive in my browser** → green **MATCH** | "This key came from hashing a public phrase onto the curve, RFC 9380. Nobody ever knew its private key. Re-derive it yourself: same address as on-chain. Only a quantum computer could sign for it." |
| 0:45–1:10 | `/pool/1` | Show stats. In **Buy cover** type `1` QOR, `30` minutes → premium appears → **Buy cover** → wallet confirm → **Done.** | "LPs earn premiums, buyers get cover. Every account here has a registered ML-DSA-87 key, with proof of possession." |
| 1:10–1:30 | `/setup` | Scroll checks 4 and 5: key **Registered and proven**, window **Open** with the three targets | "And every transaction runs in a scoped EVM window: only Canary's three contracts are allowed." |
| 1:30–1:55 | Terminal + browser side by side | Run `pnpm demo:kill` → within 5 s the browser shows the red **DEAD** banner with the claim countdown | "This is the test canary. We hold its key, so we can kill it on camera. Watch the app… it turns red by itself." |
| 1:55–2:25 | `/policies` → dialog → terminal | Policy shows **Claimable**. Click **Claim 1 QOR** → dialog shows the `pnpm pq:sign` command → copy → run in terminal → paste the signature → "4,627 bytes: length OK" → **Verify and send** → "✓ pqcVerify: signature valid" → policy **Paid** | "ECDSA is now broken, so Canary doesn't trust it. The claim needs my post-quantum signature. The app checks it with pqcVerify first, then the contract checks it again on-chain. Paid." |
| 2:25–2:40 | Terminal | `pnpm demo:try-real` → `InvalidBreakSignature … PASS`. Then show `docs/spike-logs/m4-e2e.log` line 5: replay reverts `AlreadyPaid` | "The real canary can't be faked, and a signed claim can't be replayed." |
| 2:40–2:50 | GitHub README | Scroll the "Category requirements" table; flash `docs/audit/` PDFs and `forge test` output (107 passed) | "Scoped windows, pqcVerify, a two-stage QCAI audit, Foundry tests. Canary." |

## Fallbacks during recording

- **Wallet error or window refused:** the app's red message says what to do. Re-open the window with `pnpm window open-scoped --account buyer1`, wait 10 s, retry. Cut the pause in editing.
- **Banner slow:** it polls every 5 s; if the RPC is slow, wait. Don't reload on camera.
- **Signature rejected ("does not match"):** the digest moved on (nonce or 10-minute deadline). Close the dialog and click Claim again for a fresh digest.

## After recording

Done 2026-11-29: recorded with `pnpm --filter scripts dev:record-demo` (Playwright, captions), narrated with `dev:narrate` (Windows TTS), uploaded unlisted: https://youtu.be/1gQ1WEMfLyo (v1, 2:20). Re-recorded the same day as v2 (2:01) with the QoreSeal sealed note at purchase, the note check on My cover and the claim signed in QoreX message format: https://youtu.be/_ZX57y_zcz4 (txs in `DEPLOYMENTS.md` → Demo video v2)

- Upload (YouTube unlisted or similar), then add the link to the README top line and to the project page.
- Set `VITE_VIDEO_URL` in `app/.env.local` if the hosted app should show the "Watch the demo" button.
