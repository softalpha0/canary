import { createConfig, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { config, qoreTestnet } from "./config";

/** EVM wallet: any injected EIP-1193 wallet (MetaMask) holding an eth_secp256k1 account (plan 02 §Accounts). */
export const wagmiConfig = createConfig({
  chains: [qoreTestnet],
  connectors: [injected()],
  transports: { [qoreTestnet.id]: http(config.evmRpc) },
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
