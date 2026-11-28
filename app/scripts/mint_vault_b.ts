import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { mintTo } from "@solana/spl-token";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const config = JSON.parse(fs.readFileSync(path.join(__dirname, "../src/config.json"), "utf-8"));

async function main() {
  const connection = new Connection("http://127.0.0.1:8899", "confirmed");
  const walletPath = path.join(os.homedir(), ".config/solana/id.json");
  const secret = JSON.parse(fs.readFileSync(walletPath, "utf-8"));
  const admin = Keypair.fromSecretKey(Uint8Array.from(secret));

  const mintB = new PublicKey(config.mintB);
  const vaultTokenB = new PublicKey(config.vaultTokenB);

  console.log("Минтим 100 токенов B прямо в Vault...");
  await mintTo(connection, admin, mintB, vaultTokenB, admin, 100_000_000);
  console.log("✅ Успех! Токены B теперь есть в Vault.");
}
main().catch(console.error);
