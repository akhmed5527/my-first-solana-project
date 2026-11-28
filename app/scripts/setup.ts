import * as anchor from "@coral-xyz/anchor";
import BN from "bn.js";
import {
  Connection, Keypair, PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY,
  Transaction, sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID, createMint, mintTo,
  AccountLayout, createInitializeAccountInstruction,
} from "@solana/spl-token";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


// Читаем IDL через fs — без синтаксиса assert/with { type: "json" }
const vaultIdl = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../src/idl/week8_liquidity_vault.json"), "utf-8")
);
const ammIdl = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../src/idl/simple_amm.json"), "utf-8")
);

async function createRawTokenAccount(
  connection: Connection,
  payer: Keypair,
  mint: PublicKey,
  owner: PublicKey
): Promise<PublicKey> {
  const kp = Keypair.generate();
  const lamports = await connection.getMinimumBalanceForRentExemption(AccountLayout.span);
  const tx = new Transaction().add(
    SystemProgram.createAccount({
      fromPubkey: payer.publicKey,
      newAccountPubkey: kp.publicKey,
      space: AccountLayout.span,
      lamports,
      programId: TOKEN_PROGRAM_ID,
    }),
    createInitializeAccountInstruction(kp.publicKey, mint, owner, TOKEN_PROGRAM_ID)
  );
  await sendAndConfirmTransaction(connection, tx, [payer, kp]);
  return kp.publicKey;
}

async function main() {
  const rpcUrl = "http://127.0.0.1:8899";
  const connection = new Connection(rpcUrl, "confirmed");

  const walletPath = path.join(os.homedir(), ".config/solana/id.json");
  const secret = JSON.parse(fs.readFileSync(walletPath, "utf-8"));
  const admin = Keypair.fromSecretKey(Uint8Array.from(secret));
  const adminPk = admin.publicKey;
  console.log("Admin:", adminPk.toBase58());

  const wallet = new anchor.Wallet(admin);
  const provider = new anchor.AnchorProvider(connection, wallet, { commitment: "confirmed" });
  anchor.setProvider(provider);

  const vaultProgram = new anchor.Program(vaultIdl as any, provider);
  const ammProgram = new anchor.Program(ammIdl as any, provider);

  console.log("Program IDs:", vaultProgram.programId.toBase58(), ammProgram.programId.toBase58());

  // === 1. Mints ===
  const mintA = await createMint(connection, admin, adminPk, null, 6);
  const mintB = await createMint(connection, admin, adminPk, null, 6);
  console.log("mintA:", mintA.toBase58());
  console.log("mintB:", mintB.toBase58());

  // === 2. Vault PDA ===
  const [vaultStatePda, vaultBump] = PublicKey.findProgramAddressSync(
    [Buffer.from("vault_state"), mintA.toBuffer()], vaultProgram.programId
  );

  // === 3. share_mint (authority = vault_state PDA) ===
  const shareMint = await createMint(connection, admin, vaultStatePda, null, 6);
  console.log("shareMint:", shareMint.toBase58());

  // === 4. AMM PDAs ===
  const [ammPoolPda, ammPoolBump] = PublicKey.findProgramAddressSync(
    [Buffer.from("pool"), mintA.toBuffer(), mintB.toBuffer()], ammProgram.programId
  );
  const [ammLpMintPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("lp_mint"), ammPoolPda.toBuffer()], ammProgram.programId
  );
  const [ammVaultA] = PublicKey.findProgramAddressSync(
    [Buffer.from("vault_a"), ammPoolPda.toBuffer()], ammProgram.programId
  );
  const [ammVaultB] = PublicKey.findProgramAddressSync(
    [Buffer.from("vault_b"), ammPoolPda.toBuffer()], ammProgram.programId
  );

  // === 5. Init AMM pool ===
  await ammProgram.methods.initializePool(30, ammPoolBump).accounts({
    pool: ammPoolPda, tokenAMint: mintA, tokenBMint: mintB, lpMint: ammLpMintPda,
    vaultA: ammVaultA, vaultB: ammVaultB, authority: adminPk,
    systemProgram: SystemProgram.programId, tokenProgram: TOKEN_PROGRAM_ID, rent: SYSVAR_RENT_PUBKEY,
  } as any).signers([admin]).rpc();
  console.log("AMM pool initialized");

  // === 6. Admin token accounts + mint ===
  const adminA = await createRawTokenAccount(connection, admin, mintA, adminPk);
  const adminB = await createRawTokenAccount(connection, admin, mintB, adminPk);
  const adminLp = await createRawTokenAccount(connection, admin, ammLpMintPda, adminPk);
  await mintTo(connection, admin, mintA, adminA, admin, 1_000_000_000);
  await mintTo(connection, admin, mintB, adminB, admin, 1_000_000_000);

  // === 7. Seed AMM with liquidity (500 A + 500 B) ===
  await ammProgram.methods
    .addLiquidity(new BN(500_000_000), new BN(500_000_000), new BN(0))
    .accounts({
      pool: ammPoolPda, tokenAMint: mintA, tokenBMint: mintB,
      vaultA: ammVaultA, vaultB: ammVaultB, lpMint: ammLpMintPda,
      userA: adminA, userB: adminB, userLp: adminLp, user: adminPk,
      tokenProgram: TOKEN_PROGRAM_ID,
    } as any)
    .signers([admin]).rpc();
  console.log("AMM liquidity added");

  // === 8. Vault token accounts (owner = vault_state PDA) ===
  const vaultTokenA = await createRawTokenAccount(connection, admin, mintA, vaultStatePda);
  const vaultTokenB = await createRawTokenAccount(connection, admin, mintB, vaultStatePda);
  const vaultLpAccount = await createRawTokenAccount(connection, admin, ammLpMintPda, vaultStatePda);

  // === 9. Init vault ===
  await vaultProgram.methods
    .initializeVault(vaultBump, mintB, vaultTokenA, vaultTokenB, vaultLpAccount, ammPoolPda)
    .accounts({
      vaultState: vaultStatePda, tokenMint: mintA, shareMint: shareMint,
      authority: adminPk, systemProgram: SystemProgram.programId, tokenProgram: TOKEN_PROGRAM_ID,
    } as any)
    .signers([admin]).rpc();
  console.log("Vault initialized");

  // === 10. Admin user position + share account ===
  const [userPosPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("user_position"), adminPk.toBuffer()], vaultProgram.programId
  );
  await vaultProgram.methods.openPosition().accounts({
    userPosition: userPosPda, user: adminPk, systemProgram: SystemProgram.programId,
  } as any).signers([admin]).rpc();
  const adminShare = await createRawTokenAccount(connection, admin, shareMint, adminPk);
  console.log("User position + share account created");

  // === 11. Save config ===
  const config = {
    rpcUrl,
    programId: vaultProgram.programId.toBase58(),
    ammProgramId: ammProgram.programId.toBase58(),
    mintA: mintA.toBase58(),
    mintB: mintB.toBase58(),
    shareMint: shareMint.toBase58(),
    vaultStatePda: vaultStatePda.toBase58(),
    vaultTokenA: vaultTokenA.toBase58(),
    vaultTokenB: vaultTokenB.toBase58(),
    vaultLpAccount: vaultLpAccount.toBase58(),
    ammPoolPda: ammPoolPda.toBase58(),
    ammLpMintPda: ammLpMintPda.toBase58(),
    ammVaultA: ammVaultA.toBase58(),
    ammVaultB: ammVaultB.toBase58(),
    adminPk: adminPk.toBase58(),
    adminA: adminA.toBase58(),
    adminB: adminB.toBase58(),
    adminLp: adminLp.toBase58(),
    adminShare: adminShare.toBase58(),
    userPosPda: userPosPda.toBase58(),
  };

  fs.writeFileSync(path.join(__dirname, "../src/config.json"), JSON.stringify(config, null, 2));
  console.log("\n✅ Config saved to src/config.json\n");
  console.log(JSON.stringify(config, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
