import { describe, expect, it } from "vitest";
import { preferredConnector } from "./connectors";

const injected = { id: "injected", name: "Injected" };
const metamask = { id: "io.metamask", name: "MetaMask" };
const qorex = { id: "io.qorex.wallet", name: "QoreX" };
const rabby = { id: "io.rabby", name: "Rabby Wallet" };

describe("preferredConnector", () => {
  it("binds to MetaMask even when QoreX is also installed and listed first", () => {
    expect(preferredConnector([injected, qorex, metamask])?.id).toBe("io.metamask");
  });
  it("never picks QoreX as the EVM wallet when another wallet exists", () => {
    expect(preferredConnector([injected, qorex, rabby])?.id).toBe("io.rabby");
  });
  it("falls back to window.ethereum when no wallet announced itself", () => {
    expect(preferredConnector([injected])?.id).toBe("injected");
    expect(preferredConnector([injected, qorex])?.id).toBe("injected");
  });
  it("undefined when there is nothing", () => {
    expect(preferredConnector([])).toBeUndefined();
  });
});
