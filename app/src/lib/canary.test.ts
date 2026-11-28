import { describe, expect, it } from "vitest";
import { realCanary } from "../generated/canary";
import { deriveCanary } from "./canary";

describe("in-browser canary derivation", () => {
  it("re-derives deployments/canary.json from its phrase and DST", () => {
    const d = deriveCanary(realCanary.msg, realCanary.dst);
    expect(d.address).toBe(realCanary.address);
    expect(d.pubkey).toBe(realCanary.pubkey);
    expect(d.qor).toBe(realCanary.qor);
  });
  it("a different phrase gives a different key", () => {
    expect(deriveCanary("QoreChain Canary 2026 #2", realCanary.dst).address).not.toBe(realCanary.address);
  });
});
