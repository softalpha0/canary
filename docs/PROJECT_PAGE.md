# Project page (build.qorechain.io) — copy-paste text

Fill these into the project page. Fields marked ☐ need a link that doesn't exist yet.

**Name**

```
Canary
```

**Tagline**

```
A Q-Day tripwire that pays out in post-quantum signatures.
```

**Category:** Post-Quantum dApp · **Team size:** 1 · **AI-native:** ticked

**Description**

```
Canary derives a secp256k1 public key from a public phrase with RFC 9380 hash-to-curve, so nobody knows its private key. A valid signature from it is public proof that elliptic-curve cryptography, which protects Bitcoin and Ethereum keys, is broken. LPs underwrite cover in QOR and earn premiums; when the canary dies, every active policy pays out in full. Because ECDSA can't be trusted after that moment, every withdrawal, claim and admin change requires the owner's ML-DSA-87 signature, verified on-chain with pqcVerify against the key registered with proof of possession, and every transaction runs inside an EVM window scoped to Canary's three contracts. Testnet demonstration, not insurance.
```

**How it's made**

```
Solidity 0.8.24 + Foundry (107 tests, 7 invariants at 256 runs x depth 50, 100% line coverage). A PQAuth library builds a domain-separated action digest (chain, contract, action, owner, nonce, deadline, params) and checks it with the pqcVerify and pqcKeyStatus precompiles, failing closed if they are absent. RFC 9380 hash-to-curve with @noble/curves, re-derivable in the browser. Scripts in TypeScript with @qorechain/sdk (key registration with proof, hybrid-signed native txs, scoped EVM windows), @qorechain/qoresign and @qorechain/pqc (ML-DSA-87 signing of the raw digest). Web app: React + Vite + wagmi/viem. The test pool also accepts signatures from the QoreX wallet in the browser (signArbitrary, QoreX message format), so QoreX holds the ML-DSA-87 key and MetaMask only pays gas. Policy notes are sealed in the browser with @qorechain/qoreseal (ML-KEM-1024) to the owner's key in QoreChain's KEM registry; only their hash goes on-chain. Two-stage QCAI audit: Stage 1 scored 72/100 (6 findings) and Stage 2 on the deployed code scored 85/100 (3 findings); every finding was checked against the code and pinned by a test, and none needed a contract change. See docs/AUDIT.md. Built with an AI coding agent; see AI_USAGE.md.
```

**Links**

- Repository: `https://github.com/softalpha0/canary`
- Demo (live app): `https://canary-ashen.vercel.app`
- Demo video: `https://youtu.be/_ZX57y_zcz4` (2:01, narrated, every step a real testnet tx; shows the QoreSeal sealed note and the QoreX-format claim)
- Project page: `https://build.qorechain.io/p/canary-2`
- Cover image: upload `docs/cover.png` (1200×675)

**Testnet addresses (qor1…)**

```
deployer (admin)  qor1885f205uag99tre7u0zdmr3m7ny0veg44r84qw
lp1               qor1gxz8l449kqnrm8wene9c6xe5hdw3uatdqr0djr
buyer1            qor1sctcz4y873z9anv3xn3azjrvd0c42k2vme7uuy
reporter          qor1fww04y96ggj9desg6xx8333hr4262yvt5h6rg4
```

**Contracts (EVM, chain 9800)**

```
CanaryRegistry               0x250669c6d28aee7364671965cbd6fe7db8aef180
CoverPool #0 (real canary)   0xaFd25538E37dF8dC919e0c89D8EF48123295e608
CoverPool #1 (test canary)   0xcE4FB475980A67A01bd6138Bd9e469Bc9DfB5AE7
```

**Kits used (should show Verified):** `@qorechain/sdk`, `@qorechain/pqc`, `@qorechain/qoresign`, `@qorechain/qoreseal` (+ tick QoreX integrations → TypeScript if listed as in-browser signing)

**Network features (should show Verified):** EVM window (incl. scoped), hybrid ML-DSA-87 transactions, PQC key registration with proof of possession, QoreSeal and the encryption key registry. Don't tick "Test tokens fUSD, fETH, fBTC": Canary uses native QOR only (fUSD pools are a P2 idea in the plan).

**Declared by hand:** Solidity PQC signature check (`contracts/src/lib/PQAuth.sol` → `verify`), Solidity PQC key status (`PQAuth.ownerKey`)

After saving, press **Check again** so the kits and network features are re-detected.
