import * as anchor from "@coral-xyz/anchor";
import { Connection } from "@solana/web3.js";
import BN from "bn.js";
import vaultIdl from "../idl/week8_liquidity_vault.json";
import ammIdl from "../idl/simple_amm.json";
import configJson from "../config.json";

export const CONFIG = configJson;
export { BN };

export function getConnection() {
  return new Connection(CONFIG.rpcUrl, "confirmed");
}

function buildProvider(wallet: any) {
  const connection = getConnection();
  return new anchor.AnchorProvider(connection, wallet, {
    commitment: "confirmed",
    preflightCommitment: "confirmed",
  });
}

export function getVaultProgram(wallet: any) {
  return new anchor.Program(vaultIdl as any, buildProvider(wallet));
}

export function getAmmProgram(wallet: any) {
  return new anchor.Program(ammIdl as any, buildProvider(wallet));
}

export function parseAmount(s: string, decimals = 6): BN {
  const n = parseFloat(s || "0");
  if (isNaN(n) || n <= 0) return new BN(0);
  return new BN(Math.floor(n * 10 ** decimals));
}

export function formatAmount(bn: any, decimals = 6): string {
  if (!bn) return "0";
  const v = bn.toNumber ? bn.toNumber() : Number(bn);
  return (v / 10 ** decimals).toFixed(4);
}
