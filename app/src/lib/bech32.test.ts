import { qoreAddresses } from "@qorechain/sdk";
import { getAddress, hexToBytes, toHex } from "viem";
import { describe, expect, it } from "vitest";
import { demoAccounts } from "../generated/accounts";
import { realCanary } from "../generated/canary";
import { bech32Decode, bech32Encode } from "./bech32";

const evms = [...demoAccounts.map((a) => a.evm), realCanary.address, "0x0000000000000000000000000000000000000000", "0xffffffffffffffffffffffffffffffffffffffff"];

describe("local bech32 matches the QoreChain SDK", () => {
  it.each(evms)("0x → qor1 for %s", (evm) => {
    expect(bech32Encode("qor", hexToBytes(evm as `0x${string}`))).toBe(qoreAddresses({ evm }).cosmos);
  });
  it.each(demoAccounts.map((a) => a.qor))("qor1 → 0x for %s", (qor) => {
    const { hrp, bytes } = bech32Decode(qor);
    expect(hrp).toBe("qor");
    expect(getAddress(toHex(bytes))).toBe(qoreAddresses({ cosmos: qor }).evm);
  });
  it("rejects a corrupted address", () => {
    const good = demoAccounts[0]!.qor;
    const bad = good.slice(0, -1) + (good.endsWith("q") ? "p" : "q");
    expect(() => bech32Decode(bad)).toThrow(/checksum/);
  });
});
