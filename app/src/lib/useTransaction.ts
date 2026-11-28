import { useCallback, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Transaction, ConfirmOptions } from "@solana/web3.js";

export type TxStatus = "idle" | "sending" | "confirming" | "success" | "error";

export interface TxState {
  status: TxStatus;
  signature: string | null;
  explorerUrl: string | null;
  error: string | null;
}

const EXPLORER_BASE = "https://explorer.solana.com/tx/";
const LOCALNET_PARAMS =
  "?cluster=custom&customUrl=http%3A%2F%2Flocalhost%3A8899";

export function getLocalnetExplorerUrl(signature: string): string {
  return `${EXPLORER_BASE}${signature}${LOCALNET_PARAMS}`;
}

export function useTransaction() {
  const { connection } = useConnection();
  const { sendTransaction, publicKey } = useWallet();

  const [state, setState] = useState<TxState>({
    status: "idle",
    signature: null,
    explorerUrl: null,
    error: null,
  });

  const reset = useCallback(() => {
    setState({
      status: "idle",
      signature: null,
      explorerUrl: null,
      error: null,
    });
  }, []);

  const sendAndConfirm = useCallback(
    async (transaction: Transaction, options?: ConfirmOptions) => {
      if (!publicKey) {
        const msg = "Wallet not connected";
        setState({
          status: "error",
          signature: null,
          explorerUrl: null,
          error: msg,
        });
        throw new Error(msg);
      }

      reset();
      setState((prev) => ({ ...prev, status: "sending" }));

      let signature: string | null = null;

      try {
        signature = await sendTransaction(transaction, connection, options);

        setState({
          status: "confirming",
          signature,
          explorerUrl: getLocalnetExplorerUrl(signature),
          error: null,
        });

        await connection.confirmTransaction(signature, "confirmed");

        setState({
          status: "success",
          signature,
          explorerUrl: getLocalnetExplorerUrl(signature),
          error: null,
        });

        return signature;
      } catch (err: any) {
        const message =
          err?.message ||
          (typeof err === "string" ? err : "Transaction failed");

        setState({
          status: "error",
          signature,
          explorerUrl: signature ? getLocalnetExplorerUrl(signature) : null,
          error: message,
        });

        throw err;
      }
    },
    [connection, publicKey, sendTransaction, reset]
  );

  return { ...state, sendAndConfirm, reset };
}