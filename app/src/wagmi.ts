import { createConfig, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { config, qoreTestnet } from "./config";
export { preferredConnector } from "./lib/connectors";

/**
 * EVM wallet: an injected wallet holding an eth_secp256k1 account (plan 02 §Accounts).
 * Wallets announce themselves individually (EIP-6963, wagmi's multiInjectedProviderDiscovery, on by default), so the
 * app can bind to MetaMask by its id. The generic `injected()` connector uses `window.ethereum`, which another
 * extension (QoreX) can take over when it connects; it stays only as the fallback.
 */
export const wagmiConfig = createConfig({
  chains: [qoreTestnet],
  connectors: [injected()],
  multiInjectedProviderDiscovery: true,
  transports: { [qoreTestnet.id]: http(config.evmRpc) },
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
