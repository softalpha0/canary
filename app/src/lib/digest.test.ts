import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ACTIONS, DOMAIN_TAG, actionDigest, paramsHash } from "./digest";

// Exported by Foundry (contracts/test/PQAuth.t.sol): the JS digest must equal PQAuth.digest byte for byte.
const v = JSON.parse(readFileSync(resolve(__dirname, "../../../contracts/test/vectors/digest.json"), "utf8"));

describe("actionDigest matches the Foundry test vector", () => {
  it("domain tag and action constant", () => {
    expect(DOMAIN_TAG).toBe(v.domainTag);
    expect(ACTIONS.CLAIM_PAYOUT).toBe(v.action);
  });
  it("paramsHash for CLAIM_PAYOUT(policyId, recipient)", () => {
    expect(paramsHash.CLAIM_PAYOUT(BigInt(v.paramPolicyId), v.paramRecipient)).toBe(v.paramsHash);
  });
  it("digest", () => {
    expect(
      actionDigest({
        chainId: BigInt(v.chainId),
        verifyingContract: v.verifyingContract,
        action: v.action,
        owner: v.owner,
        nonce: BigInt(v.nonce),
        deadline: BigInt(v.deadline),
        paramsHash: v.paramsHash,
      }),
    ).toBe(v.digest);
  });
});
