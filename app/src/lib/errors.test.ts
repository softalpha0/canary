import { describe, expect, it } from "vitest";
import { describeFailure } from "./errors";

const f = (text: string, extra: object = {}) => describeFailure({ text, ...extra });

describe("error mapping gives a next step", () => {
  it("out-of-scope window refusal (text seen in SPIKE S2) is not reported as 'exhausted'", () => {
    const s2 =
      "failed to broadcast transaction: the EVM authorisation window for qor1l69… does not admit this transaction: the window does not list 0x66B774a7C51089162CFCAB2Eade7C624135f3A9c as an allowed recipient: EVM authorisation window exhausted";
    expect(f(s2)).toMatch(/doesn't include Canary's contracts/);
  });
  it("custom errors decoded from the ABI", () => {
    expect(describeFailure({ text: "", errorName: "CooldownActive", args: [1767225600n] })).toMatch(/^Withdrawal unlocks at /);
    expect(describeFailure({ text: "", errorName: "PQBadSignature" })).toMatch(/start the action again/);
    expect(describeFailure({ text: "", errorName: "NoCapacity", args: [10n ** 18n] })).toMatch(/1 QOR more cover/);
    expect(describeFailure({ text: "", errorName: "SomethingNew" })).toMatch(/SomethingNew/);
  });
  it("wallet rejection", () => {
    expect(f("User rejected the request.", { code: 4001 })).toMatch(/Nothing was sent/);
  });
  it("RPC trouble and unknown errors", () => {
    expect(f("Failed to fetch")).toMatch(/RPC didn't answer/);
    expect(f("weird")).toMatch(/^Something went wrong: weird/);
  });
});
