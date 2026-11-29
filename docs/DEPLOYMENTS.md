# Deployments

Testnet only: qorechain-diana, EVM chain 9800. Addresses, tx hashes, block numbers and dates. Machine-readable copies live in `deployments/*.json`.

## Demo accounts (eth_secp256k1, coin type 60)

Current accounts, created 2026-11-28 (see `DECISIONS.md` D-012). All four hold a registered, possession-proven ML-DSA-87 key.

| Name | qor1 | 0x |
|---|---|---|
| deployer (admin) | `qor1885f205uag99tre7u0zdmr3m7ny0veg44r84qw` | `0x39e8953E9cEA0A558f3Ee3C4dD8e3BF4C8F66515` |
| lp1 | `qor1gxz8l449kqnrm8wene9c6xe5hdw3uatdqr0djr` | `0x41847FD6a5b0263d9Dd99e4b8d1b34bB5d1E756D` |
| buyer1 | `qor1sctcz4y873z9anv3xn3azjrvd0c42k2vme7uuy` | `0x8617815487f4445ecD9134E3d1486c6Bf155594c` |
| reporter | `qor1fww04y96ggj9desg6xx8333hr4262yvt5h6rg4` | `0x4B9cFA90BA422456e608D18C78c6371D55A5118b` |

Test canary (key in `.env`): `0x2C72918947e6b3898922f6f4Fbbb825060B0A29A`.

Setup on 2026-11-28 (faucet 100 QOR → deployer, then):

| Step | Tx | Height |
|---|---|---|
| deployer: `MsgRegisterPQCKeyV2` with proof | `4812A3B43C25EB7286D43D9F9FDFBB9EB5ADD5A9499994C236E0D105590FB656` | 10915019 |
| deployer → lp1, 35 QOR (hybrid ML-DSA-87) | `670D279468DF824DCDB226C7E403E373DAA09AFE54AC9B994E4A9C7F25B3D0FE` | 10915035 |
| deployer → buyer1, 10 QOR (hybrid) | `3E98D1920080CF22C4E937E8280FA0D0AE6A72FB93982C35743F4E8A1CC6C617` | 10915046 |
| deployer → reporter, 5 QOR (hybrid) | `2DCE72F77C64342897C56E4622659405DF260D9B3BCB34B3C73ECF0FA3F00805` | 10915055 |
| lp1: register with proof | `3AC2DEBA54EB331E0AD51AC3E808C74CF4F7DA4EE3CF8AE52EAC452440020602` | 10915071 |
| buyer1: register with proof | `D37AB54623F7B5F7C2D0F61E5BAEEC4EA009888A21AC089BDCFE101CDC57C5A1` | 10915081 |
| reporter: register with proof | `DF59D6BC4FA6C96E39B79CBD225F6E1FC1A3813C8FAE87F4C6B0312F34497D35` | 10915094 |

### Retired M0 accounts (spike evidence only)

Used for SPIKES S1–S5 on 2026-11-22. Their keys were lost with the cloud sandbox; the spike txs below stay valid evidence.

| Name | qor1 | 0x |
|---|---|---|
| deployer | `qor1l69nm6wn5s999z4t0wtxum3xm58x3z4wghxvu9` | `0xfE8b3De9D3A40a528aaB7B966e6e26DD0e688aae` |
| lp1 | `qor15uwachj8qyczfrfedktxkx2keulhe8htlhmwk9` | `0xa71ddC5e470130248D396d966b1956CF3f7c9eEb` |
| buyer1 | `qor1fhmw6u03zl0llvhxfk4hfzsxrua8reftcxtzjj` | `0x4DF6ED71f117dfFfB2e64Dab748A061f3A71e52B` |
| reporter | `qor1lp0nlay9uredcr965rfetem4chm9nrw8uqpwfz` | `0xf85f3fF485e0F2Dc0CBaA0D395e775c5f6598Dc7` |
| test canary | | `0x0Ae21f953E44fcf539D3842f2A5A6D8e2095c7A5` |

## Spike contracts (M0)

Throwaway contracts from S2 (2026-11-22). Not part of Canary.

| Contract | Address | Deploy tx | Block | Route |
|---|---|---|---|---|
| Counter | `0x66b774a7c51089162cfcab2eade7c624135f3a9c` | `0xc3fdc329272b0dfa21fe00c9dde2812292b4d93437ed4f55fcda9073b1146469` | 10575451 | viem |
| PQProbe | `0xc8815608dbf829a9a42e80c3392c17b091a85e0f` | `0x29b69e0eb0cf9672604267e7318e2efeb00f4c5cc10e5951f7329bdd8c1db76f` | 10575452 | viem |
| Counter | `0x95D0A6F4E64989336B776d142AbAf5C675280A3B` | `0xdb5af29daf64fbcaba0d04be865786a43deb7b5ba0eb2973227357499a9a6362` | 10575513 | forge script |

### Network-feature evidence so far

| Feature | Tx (native lane unless 0x) |
|---|---|
| PQC key registration with proof (×4) | `68C64149…D7CC`, `54293291…FB22`, `E3C64EC3…EE55`, `B0782133…CD67` (full hashes in SPIKES.md S1) |
| Hybrid ML-DSA-87 txs (bank sends) | `05E29506…5E8A`, `A0441F4B…9EEB`, `040CB8EB…CB53` |
| EVM window, unscoped | `610C8E8E…BA96`, `264D73FF…E002` |
| EVM window, scoped | `F9D069B9…17F6` (targets PQProbe), `5BFC8518…993E` (targets Counter + PQProbe) |
| PQ-authorised EVM call | `0x45cbdf4f64b719ec1c4f45ff13f583fd2db7822cae405267346b0237fc8085e6` |

## Canary contracts

Deployed 2026-11-28 by `deployer` with `pnpm deploy:testnet` (viem route, D-007), msgMode RAW (D-001). Code = commit `3959f65` contracts, audited in QCAI Stage 1 (`AUDIT.md`). Log: `spike-logs/m2-deploy-testnet.log`.

| Contract | Address | Deploy tx | Block |
|---|---|---|---|
| CanaryRegistry | `0x0400974934838d526De9390B68BfaB0a96E86A6E` | `0x6bc2e9fe6e41ed061c5bd84e1b87035e9bf2afe025f9b36deb98a48af4454266` | 10915185 |
| CoverPool #0 (real canary) | `0xaFd25538E37dF8dC919e0c89D8EF48123295e608` | `0x132c9a4246ce2f787bd406eaeb2483ba3c0a1958aea5ccbaf45d2768c587dbd2` | 10915187 |
| CoverPool #1 (test canary) | `0x47ad5572c33f8Ba9AEEb740Ca2Fbd3f6662dcDbE` | `0x9437d9a5e79f48ba6a264a7af92ae8950f926afe4ea9230e04aa44d34cb2a6f7` | 10915190 |

- Unscoped deploy window (deployer): `EA6D948E3D9A16016FC5336A0D18E561A8A52E738BC0B0E19D9BA6B52DF8B134`, height 10915175.
- Checks: `pnpm verify:bytecode` → all MATCH; `pnpm canary:verify` → ALL PASS, incl. canary #0 on-chain == derived `0xcE071018914e03Cb1eC2aD9e3EbbA7af87dB305D` (`spike-logs/m2-verify-canary.log`).

### Seeding and first PQ-authorised calls (`pnpm --filter scripts seed`, log `spike-logs/m2-seed.log`)

| Step | Tx | Block |
|---|---|---|
| lp1 scoped window (targets: registry + both pools) | `371A257DC4F449405A50D471117F3D4AA15877CDFF22FB97ACF1BB12B56A697A` | 10915255 |
| lp1 deposit 20 QOR → test pool | `0x19947674a6e152a0e3708946601f11336c3481d39639006ffceab32957a6fbfc` | 10915280 |
| lp1 deposit 10 QOR → real pool | `0x14d8cd421d8c3154c792692e16aa99c895e8c4932fd59764c26655bb588f8bf2` | 10915282 |
| **ML-DSA-87-signed `requestWithdraw`** (pqcVerify on-chain, gas 341,707) | `0x00219dc6cef0fd37254a38cbe07297a136f33e4db5746fc5f35d871832ab6075` | 10915287 |
| **ML-DSA-87-signed `cancelWithdraw`** | `0x0065518ad624363be5b671f03395bb5ce1b9c7998bded31b0a82ad97034044b0` | 10915295 |

### M3 browser walkthrough (2026-11-28, buyer1, test pool)

Done in the web app (`pnpm --filter app dev`) as buyer1, with the scripted wallet stand-in (`scripts/dev/signer-proxy.ts`, DECISIONS D-013). Screenshots in `docs/screenshots/`.

| Step | Screenshot | Tx | Block |
|---|---|---|---|
| buyer1 scoped window | `01a`, `01b` (Setup: checks 1, 4, 5 green) | `F10972C300AA00541D5169080700FFF080DC161FC2DF9CDFD75FDD88FE189C90` | 10915520 |
| Deposit 1 QOR | `02-deposit.jpg` | `0x3452397fabe2620443ad2c7b22accf9f82b3689631b2925d013e5d10ebcba858` | 10916777 |
| Buy 1 QOR cover, 30 min | `03-buy-cover.jpg` | `0x97a34baa7f7ee36a0c864fab15a70395e732fd38e54858df04daf83a8420e99d` | 10916801 |
| **ML-DSA-signed `requestWithdraw`** | `04a-sign-request.jpg`, `04b-request-cooldown.jpg` | `0xc714b48391f77a0bbdafb1bfb22d11486a99da5ea82282b3128b17e75758eb2d` | 10916842 |
| **ML-DSA-signed `executeWithdraw`** after the 120 s cooldown | `05-withdraw-executed.jpg` | `0x60570d2d89a491c79b5efddd35a0806b9e268290555832aec47bf19b7e2d7496` | 10916952 |

### M4 end-to-end run (2026-11-28 15:30 UTC, `pnpm --filter scripts e2e`, log `spike-logs/m4-e2e.log`): ALL PASS

| # | Check | Result | Tx | Block |
|---|---|---|---|---|
| 1 | Real canary #0 refuses a forged break proof (simulated) | `InvalidBreakSignature` | — | — |
| — | reporter scoped window | opened | `E2A313840C20D3BC215EF13DB9542F48BCAA069082F1DCC57FBB483583D5373C` | 10917151 |
| 2 | buyer1 buys 2 QOR cover, 1 h (policy #1) | success | `0xbd7d0817f715920ed4b98e5e989efe4540e314bfb8b0bea54ab40dc102ba32fe` | 10917164 |
| 3 | reporter kills TEST canary #1 (`reportBreak`) | dead, deadAt 1795879834 | `0x92326f4db26c90bd0f4e218212e677e115a2c6fd9b60ccf51fe8fda219d3aabe` | 10917169 |
| 4 | **buyer1 claims with an ML-DSA-87 signature** (pqcVerify on-chain), 2 QOR paid | success, gas 286,817 | `0xe57980767fbcb19a22755561712d5db4584676be99c0c4b92f34441200117739` | 10917180 |
| 5 | Replay of the same signed claim (simulated) | reverts `AlreadyPaid` | — | — |
| 6 | Reporter bounty (`claimBounty`), 0.18 QOR | success | `0xe696a0f15a714f9deae2a13b0cfb5562faa719f26072fdc01e0fad8b8ad87d79` | 10917184 |

The app turned red without a reload: `docs/screenshots/06-dead-banner.jpg`. The test canary is now dead for good; plan M7 redeploys a fresh test registry + pool for the video (the real canary pool stays).

## Fresh TEST canary for the demo (2026-11-28, `pnpm --filter scripts deploy:test-fresh`, log `spike-logs/m7-deploy-test-fresh.log`)

The E2E run killed the test canary, and a dead canary stays dead, so plan M7's fresh test registry + pool were deployed. **The real canary pool #0 was not redeployed** (D-010); it keeps reading the original registry `0x0400…6A6E`, where the real canary is alive. `deployments/testnet.json` now points at the new registry and test pool and lists the retired ones under `previous`.

| Contract | Address | Tx | Block |
|---|---|---|---|
| CanaryRegistry (current; #0 real, #1 test) | `0xC32709AF37eF038B1e9Ff7CcEe2c6Dc6afadd6c6` | `0x72543434cb1e6a1ccc9904215b6f7820ebf73a684d0f519962fccf7ffeb9aae7` | 10925883 |
| CoverPool #1 (test canary, current) | `0xB2274bf96405CEde8B692C10f907aC1412B2CEA6` | `0xa614c8ffe19655fd2bd1a622977dd92d179ce06028917dc3bcb1d11b0ab3e831` | 10925885 |
| deployer deposit 10 QOR → new test pool | | `0xa2102c66b15a6ca0c2871ffd8add151a8751c1a1ddcf76c9179e126aa3824f04` | 10925923 |

Deployer windows: unscoped `E0AC523BE240CE95A5E6FDF07B99B1DC6E1471F6AAB1F9BA9EBA855A68F1EC6E` (10925789), scoped to the new targets `4201EAFCBDA085F522FDF15DE1A49BA3F57BA9165AE4153309AA84B9018A2075` (10925904). `verify:bytecode` ALL MATCH; `canary:verify` ALL PASS against the new registry.

Retired: registry `0x0400974934838d526De9390B68BfaB0a96E86A6E` (test canary dead, E2E) and test pool `0x47ad5572c33f8Ba9AEEb740Ca2Fbd3f6662dcDbE`.

## Demo video takes (2026-11-28, `pnpm --filter scripts dev:record-demo`)

The video is recorded by Playwright driving the app (installed Chrome) with on-screen captions; every step is a real testnet tx. Each take kills the test canary, so each needs a fresh test registry + pool (`deploy:test-fresh`).

| Take | Test registry / pool | Txs | Result |
|---|---|---|---|
| 1 | `0xC32709AF…d6c6` / `0xB2274bf9…2CEA6` | cover `0x1a8357475d887098a1b4fd02006ab8713045e0fc51128def5de127d3c1cafa44`, claim `0xc2b347dae3009d8fd0550ea52e3bf1301c7e27632d0d2cac93669d74711a8ecf` | 3:00.2, over the limit; discarded |
| 2 (final, 2:20) | `0x17d7ac41…cd69` / `0x8B55E082…43CD` (log `spike-logs/m7-deploy-test-fresh-2.log`) | cover `0xff2e68eaff4fb7e2afd65accbdbce05fe455906725a63b9f98adc04e643f9723`, kill `0x14a6d9c480afa91c4f58a2f92e66d5805e2a2260b54a56afe6cb8366c791039a` (block 10928290), **ML-DSA-signed claim** `0xf9af9b20412f67b3d54cacfbaa58928175e8bb7a91fc931cc78f4621a7999dfa` | used |

### Current test registry + pool (after the video; log `spike-logs/m7-deploy-test-fresh-3.log`)

| Contract | Address | Tx | Block |
|---|---|---|---|
| CanaryRegistry (current) | `0xF5d47af38EC663f20bF8aefa45399384643C9289` | `0x6cfbe0a522a437cbb57d767c59a5318fabf38f99b6cc09e53c6df189d0f54d1f` | 10937700 |
| CoverPool #1 (test, current) | `0xd634CD25e61E34c05625352ADB71ac140DcEC3C0` | `0xa50b0f520b483a830e8d3a14b853cda84d97701c4eedb731f8773c818dd8622a` | 10937702 |
| deployer deposit 8 QOR | | `0x7930250b6a46fef17dcb6d241f7c391965206206573083607e95833a57e85205` | 10937746 |

Bytecode MATCH for both. The real pool `0xaFd25538…e608` is unchanged throughout.

## QoreX-mode test pool (2026-11-29, `pnpm --filter scripts deploy:test-fresh --msg-mode 1`, log `spike-logs/m7-deploy-test-qorex.log`)

Same audited source, `msgMode = 1` (QOREX) so QoreX `signArbitrary` signatures verify (SPIKES S3 Track A, D-015). `cast call … "msgMode()(uint8)"` → 1 (real pool `0xaFd2…e608` → 0).

| Contract | Address | Tx | Block |
|---|---|---|---|
| CanaryRegistry (retired after the v2 video) | `0xaa688b18c856f0ac8b9e89ad803eb47fc307316d` | `0x3d5e901bb0ffa19adb928d74b2b25653135cd6eabf1c8558ca121d4d70daa104` | 10957796 |
| CoverPool #1 (test, QOREX mode, retired) | `0x673061c7b9Cb30E6a690Ff40aF6712fe4FFE95E8` | `0x2a171fcd0faf672704834f7485abb498835fb0375be93282f627ccf0d866ffa9` | 10957798 |
| deployer deposit 8 QOR | | `0xaf7a8e4693ae95a988831c96e9550d298342f4600ff5d7e3b9691e86806f08ca` | 10957849 |

Bytecode MATCH for both. The previous RAW test registry `0xF5d4…9289` / pool `0xd634…C3C0` are retired (listed under `previous`).

### First QoreX-signed action, in the browser (2026-11-29, live app, owner's Chrome)

MetaMask (buyer1 `0x8617…594c`) submits and pays; the QoreX account `0x85a4bca6755de003884f897a2e6ec7be9153be46` owns the shares and signs with its ML-DSA-87 key via QoreX `signArbitrary` ("Sign with QoreX and send"); the pool (msgMode QOREX) verifies it with `pqcVerify`.

| Step | Tx | Block |
|---|---|---|
| Deposit 0.1 QOR, receiver = QoreX account | `0xaa416851cf0130b9d3878c08fe4679d6c30922c15ffee61057e7b386ccb65155` | 10962496 |
| **`requestWithdraw` signed by QoreX** (NonceUsed owner `0x85a4…`, nonce 0, REQUEST_WITHDRAW; WithdrawRequested #0) | `0x541115bc040c9d643a20f1342a33c746c50c0a335acbaa3a9054f5c1a0e1ee48` | 10962535 |

### QoreSeal sealed policy notes (2026-11-29, D-016)

| Step | Tx | Height / block |
|---|---|---|
| buyer1 `MsgRegisterKEMKey` (ML-KEM-1024, 1,568 bytes; `pnpm seal:register`) | `97B680B56D102BFB5240F87AE8CF89DC95DEC3F8F78C1F7AA3D132A0C0C8C741` | 10962743 |
| lp1 `MsgRegisterKEMKey` | `B53C843B340B6B0929065659DCFE438CC2DD6CACF26FBF24311AD2D6526B7B23` | 10962751 |
| buyer1 buys 0.1 QOR cover with a note sealed **in the browser** to its registered key; policy #0 `noteHash` = `0x563fd2181fe62acbaa05882a88ac4fd31eb86a9cdab75a1056e807c53a40b70b` | `0x5afd3c74690170ec1f131824ca413b347430db5c06d1427bb19bb771635e73f1` | |

`pnpm seal:open --account buyer1 --envelope <from My cover>` decrypted the note with buyer1's key; the envelope's keccak256 equals the on-chain `noteHash`. Log: `spike-logs/qoreseal-register-2026-11-29.log`.

### Demo video v2 (2026-11-29, `pnpm --filter scripts dev:record-demo`, live app)

Recorded on the QoreX-mode test pool `0x6730…95E8`. Shows the sealed note at purchase and the claim signed in QoreX's message format (`pq:sign --mode qorex`).

| Step | Tx |
|---|---|
| buyer1 buys 1 QOR cover for 30 min with a QoreSeal note (policy #2, `noteHash` `0x23a40814…5fb5d86`) | `0x8f75d356bac399ba8e40c2b37e363c184fde9a8b4f445bbefd73d4f440b343db` |
| reporter kills the TEST canary (`pnpm demo:kill`); the app's banner turned red 5.7 s after the kill started | (see the `demo:kill` output in the video) |
| buyer1 `claimPayout`, ML-DSA-87 signature in QOREX format, checked by `pqcVerify` | `0xf7092b5d6b06eb5d55305d7463158873b6ac80d184667751cd966bd674c8535f` |

### Fresh QoreX-mode test pool after the v2 video (2026-11-29, `deploy:test-fresh --msg-mode 1`, log `spike-logs/m7-deploy-test-qorex-2.log`)

| Contract | Address | Tx | Block |
|---|---|---|---|
| CanaryRegistry (current) | `0x250669c6d28aee7364671965cbd6fe7db8aef180` | `0x4d8d7494bbaeb6d13a5ca37ae45d75e85d5002e5be210917f38a9669d7120196` | 10963612 |
| CoverPool #1 (test, QOREX mode) | `0xcE4FB475980A67A01bd6138Bd9e469Bc9DfB5AE7` | `0x079153089db7172be474399b4942210ca2d285bc743a4a444fca96adadc1500d` | 10963614 |
| deployer deposit 8 QOR | | `0xd582371dab797d24770f3996d5c81b4668b8440f0130321f99861fe0e06fc1f2` | 10963662 |

Bytecode MATCH for both. Scoped windows reopened for deployer, buyer1 and reporter on the new targets.
