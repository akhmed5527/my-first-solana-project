import * as anchor from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount } from "@solana/spl-token";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const config = JSON.parse(fs.readFileSync(path.join(__dirname, "../src/config.json"), "utf-8"));
const vaultIdl = JSON.parse(fs.readFileSync(path.join(__dirname, "../src/idl/week8_liquidity_vault.json"), "utf-8"));

async function main() {
  const connection = new Connection("http://127.0.0.1:8899", "confirmed");
  const walletPath = path.join(os.homedir(), ".config/solana/id.json");
  const secret = JSON.parse(fs.readFileSync(walletPath, "utf-8"));
  const admin = Keypair.fromSecretKey(Uint8Array.from(secret));
  
  console.log("Создаем ATA для Share-токенов...");
  await getOrCreateAssociatedTokenAccount(
    connection, admin, new PublicKey(config.shareMint), admin.publicKey
  );

  console.log("Создаем User Position...");
  const wallet = new anchor.Wallet(admin);
  const provider = new anchor.AnchorProvider(connection, wallet, { commitment: "confirmed" });
  anchor.setProvider(provider);
  const vaultProgram = new anchor.Program(vaultIdl as any, provider);

  const [userPosPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("user_position"), admin.publicKey.toBuffer()],
    vaultProgram.programId
  );
  
  const posInfo = await connection.getAccountInfo(userPosPda);
  if (!posInfo) {
    await vaultProgram.methods.openPosition().accounts({
      userPosition: userPosPda,
      user: admin.publicKey,
      systemProgram: SystemProgram.programId,
    } as any).signers([admin]).rpc();
    console.log("✅ User Position создан!");
  } else {
    console.log("✅ User Position уже существует.");
  }
}
main().catch(console.error);
