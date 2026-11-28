import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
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

  const mintA = new PublicKey(config.mintA);

  console.log("Создаем ATA (если нет)...");
  const ata = await getOrCreateAssociatedTokenAccount(connection, admin, mintA, admin.publicKey);

  console.log("Минтим 100 токенов...");
  await mintTo(connection, admin, mintA, ata.address, admin, 100_000_000);
  console.log("✅ Успех! 100 токенов A зачислены на:", ata.address.toBase58());
}
main().catch(console.error);
