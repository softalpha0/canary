/**
 * Send a CoverPool / CanaryRegistry call through the connected EVM wallet:
 * explicit gas = eth_estimateGas × 1.25 (DECISIONS D-004), fees with the network floor, receipt awaited,
 * failures mapped to a plain next step (lib/errors.ts). Estimation runs first, so most reverts are caught
 * before the wallet prompt and before a window slot is spent.
 */
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import type { Abi, Address, Hex } from "viem";
import { useAccount, useWalletClient } from "wagmi";
import { qoreTestnet } from "../config";
import { FALLBACK_GAS, fees, padGas, publicClient } from "../lib/chain";
import { explain } from "../lib/errors";

export interface TxRequest {
  address: Address;
  abi: Abi;
  functionName: string;
  args: readonly unknown[];
  value?: bigint;
}

export type TxState =
  | { status: "idle" }
  | { status: "estimating" }
  | { status: "signing" }
  | { status: "confirming"; hash: Hex }
  | { status: "done"; hash: Hex }
  | { status: "error"; message: string; hash?: Hex };

export function useSendTx() {
  const { address: account, chainId } = useAccount();
  const { data: wallet } = useWalletClient();
  const qc = useQueryClient();
  const [state, setState] = useState<TxState>({ status: "idle" });

  const send = useCallback(
    async (req: TxRequest): Promise<Hex | undefined> => {
      let hash: Hex | undefined;
      try {
        if (!account || !wallet) throw new Error("Connect your EVM wallet first.");
        if (chainId !== qoreTestnet.id) throw new Error("chain mismatch");
        setState({ status: "estimating" });
        const call = { address: req.address, abi: req.abi, functionName: req.functionName, args: req.args, value: req.value ?? 0n, account };
        let gas: bigint;
        try {
          gas = padGas(await publicClient.estimateContractGas(call as never));
        } catch (e) {
          // A decoded revert is final; anything else (RPC hiccup) falls back to a fixed limit.
          const msg = explain(e);
          if (!msg.startsWith("Something went wrong") && !msg.startsWith("The testnet RPC")) throw e;
          gas = FALLBACK_GAS;
        }
        setState({ status: "signing" });
        hash = await wallet.writeContract({ ...call, chain: qoreTestnet, gas, ...(await fees()) } as never);
        setState({ status: "confirming", hash });
        const receipt = await publicClient.waitForTransactionReceipt({ hash });
        if (receipt.status !== "success") throw new Error(`The transaction reverted on chain (${hash}).`);
        setState({ status: "done", hash });
        void qc.invalidateQueries();
        return hash;
      } catch (e) {
        setState({ status: "error", message: e instanceof Error && e.message === "Connect your EVM wallet first." ? e.message : explain(e), hash });
        return undefined;
      }
    },
    [account, chainId, wallet, qc],
  );

  return { send, state, reset: () => setState({ status: "idle" }) };
}
