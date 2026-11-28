import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import {
  getAssociatedTokenAddressSync,
  createAssociatedTokenAccountInstruction,
  createMintToInstruction,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import {
  CONFIG, getVaultProgram, parseAmount,
} from "./lib/program";
import { useTransaction } from "./lib/useTransaction";

const getExplorerLink = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=http%3A%2F%2Flocalhost%3A8899`;

type Status = { kind: "idle" | "ok" | "err" | "busy"; msg: string; sig?: string };

export default function App() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const { publicKey, connected, sendTransaction } = wallet;

  const [status, setStatus] = useState<Status>({ kind: "idle", msg: "" });
  const [solBal, setSolBal] = useState(0);
  const [balA, setBalA] = useState(0);
  const [balShares, setBalShares] = useState(0);
  const [vaultTotalTokens, setVaultTotalTokens] = useState(0);
  const [vaultTotalShares, setVaultTotalShares] = useState(0);
  const [positionOpen, setPositionOpen] = useState(false);

  const [depositAmt, setDepositAmt] = useState("10");
  const [withdrawShares, setWithdrawShares] = useState("5");
  const [swapAmt, setSwapAmt] = useState("1");
  const [swapMinOut, setSwapMinOut] = useState("0");
  const [swapAtoB, setSwapAtoB] = useState(true);
  const [posAmtA, setPosAmtA] = useState("5");
  const [posAmtB, setPosAmtB] = useState("5");
  const [posMinLp, setPosMinLp] = useState("0");
  const [closeMinA, setCloseMinA] = useState("0");
  const [closeMinB, setCloseMinB] = useState("0");
  const [collectLp, setCollectLp] = useState("1");

  const isAdmin = publicKey && publicKey.toBase58() === CONFIG.adminPk;

  const userAtaA = publicKey
    ? getAssociatedTokenAddressSync(new PublicKey(CONFIG.mintA), publicKey)
    : null;
  const userAtaShare = publicKey
    ? getAssociatedTokenAddressSync(new PublicKey(CONFIG.shareMint), publicKey)
    : null;
  const userPosPda = publicKey
    ? PublicKey.findProgramAddressSync(
        [Buffer.from("user_position"), publicKey.toBuffer()],
        new PublicKey(CONFIG.programId)
      )[0]
    : null;

  async function refresh() {
    if (!publicKey) return;
    try {
      const vaultProgram = getVaultProgram(wallet as any);
      const vaultStatePda = new PublicKey(CONFIG.vaultStatePda);

      // 1. SOL
      const solBalance = await connection.getBalance(publicKey);
      setSolBal(solBalance / 1e9);

      // 2. Токен A
      let tokenABalance = 0;
      if (userAtaA) {
        const bal = await connection.getTokenAccountBalance(userAtaA).catch(() => null);
        if (bal) tokenABalance = bal.value.uiAmount || 0;
      }
      setBalA(tokenABalance);

      // 3. Share-токены
      let shareBalance = 0;
      if (userAtaShare) {
        const bal = await connection.getTokenAccountBalance(userAtaShare).catch(() => null);
        if (bal) shareBalance = bal.value.uiAmount || 0;
      }
      setBalShares(shareBalance);

      // 4. Vault
      let vTokens = 0;
      let vShares = 0;
      let pOpen = false;
      try {
        const vaultStateAccount = await vaultProgram.account.vaultState.fetch(vaultStatePda);
        vTokens = vaultStateAccount.totalTokens.toNumber() / 1_000_000;
        vShares = vaultStateAccount.totalShares.toNumber() / 1_000_000;
        pOpen = vaultStateAccount.positionOpen;
      } catch (e) {
        console.log("Vault state не найден (возможно, еще не инициализирован)");
      }
      setVaultTotalTokens(vTokens);
      setVaultTotalShares(vShares);
      setPositionOpen(pOpen);

    } catch (e: any) {
      console.error("Ошибка обновления:", e);
    }
  }

  useEffect(() => { refresh(); }, [publicKey, connected]);

  async function ensureUserSetup(): Promise<{ ataA: PublicKey; ataShare: PublicKey }> {
    if (!publicKey || !userAtaA || !userAtaShare || !userPosPda) throw new Error("No wallet");
    const vaultProgram = getVaultProgram(wallet as any);

    const ataAInfo = await connection.getAccountInfo(userAtaA);
    const ataShareInfo = await connection.getAccountInfo(userAtaShare);
    const ix = [];
    if (!ataAInfo) ix.push(createAssociatedTokenAccountInstruction(publicKey, userAtaA, publicKey, new PublicKey(CONFIG.mintA)));
    if (!ataShareInfo) ix.push(createAssociatedTokenAccountInstruction(publicKey, userAtaShare, publicKey, new PublicKey(CONFIG.shareMint)));
    if (ix.length > 0) {
      const tx = new Transaction().add(...ix);
      tx.feePayer = publicKey;
      tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;
      const sig = await sendTransaction(tx, connection);
      await connection.confirmTransaction(sig, "confirmed");
    }

    const posInfo = await connection.getAccountInfo(userPosPda);
    if (!posInfo) {
      await vaultProgram.methods.openPosition().accounts({
        userPosition: userPosPda, user: publicKey, systemProgram: SystemProgram.programId,
      } as any).signers([]).rpc();
    }
    return { ataA: userAtaA, ataShare: userAtaShare };
  }

  async function doDeposit() {
    try {
      setStatus({ kind: "busy", msg: "Preparing..." });
      if (!publicKey || !userAtaA || !userAtaShare) return;
      const { ataA } = await ensureUserSetup();
      const vaultProgram = getVaultProgram(wallet as any);
      const amt = parseAmount(depositAmt);
      setStatus({ kind: "busy", msg: `Depositing ${depositAmt}...` });
      
      const sig = await vaultProgram.methods.deposit(amt).accounts({
        vaultState: new PublicKey(CONFIG.vaultStatePda),
        tokenMint: new PublicKey(CONFIG.mintA),
        userTokenAccount: ataA,
        vaultTokenAccount: new PublicKey(CONFIG.vaultTokenA),
        shareMint: new PublicKey(CONFIG.shareMint),
        userShareAccount: userAtaShare,
        userPosition: userPosPda!,
        user: publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      } as any).signers([]).rpc();
      
      setStatus({ kind: "ok", msg: `✅ Deposit успешен!`, sig });
      await refresh();
    } catch (e: any) {
      setStatus({ kind: "err", msg: `❌ ${e.message?.slice(0, 200) || e}` });
    }
  }

  async function doWithdraw() {
    try {
      setStatus({ kind: "busy", msg: "Withdrawing..." });
      if (!publicKey || !userAtaA || !userAtaShare) return;
      await ensureUserSetup();
      const vaultProgram = getVaultProgram(wallet as any);
      
      const sig = await vaultProgram.methods.withdraw(parseAmount(withdrawShares)).accounts({
        vaultState: new PublicKey(CONFIG.vaultStatePda),
        tokenMint: new PublicKey(CONFIG.mintA),
        userTokenAccount: userAtaA,
        vaultTokenAccount: new PublicKey(CONFIG.vaultTokenA),
        shareMint: new PublicKey(CONFIG.shareMint),
        userShareAccount: userAtaShare,
        userPosition: userPosPda!,
        user: publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      } as any).signers([]).rpc();
      
      setStatus({ kind: "ok", msg: `✅ Withdraw успешен!`, sig });
      await refresh();
    } catch (e: any) {
      setStatus({ kind: "err", msg: `❌ ${e.message?.slice(0, 200) || e}` });
    }
  }

  async function doMintTest() {
    try {
      if (!publicKey || !userAtaA) return;
      setStatus({ kind: "busy", msg: "Minting test tokens..." });
      await ensureUserSetup();

      const tx = new Transaction().add(
        createMintToInstruction(
          new PublicKey(CONFIG.mintA),
          userAtaA,
          publicKey,
          100_000_000
        )
      );
      tx.feePayer = publicKey;
      tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

      setStatus({ kind: "busy", msg: "Approve in Phantom..." });
      const sig = await sendTransaction(tx, connection);
      setStatus({ kind: "busy", msg: "Confirming..." });
      await connection.confirmTransaction(sig, "confirmed");

      setStatus({ kind: "ok", msg: `✅ Mint успешен!`, sig });
      await refresh();
    } catch (e: any) {
      setStatus({ kind: "err", msg: `❌ ${e.message?.slice(0, 200) || e}` });
    }
  }

  async function doSwap() {
    try {
      if (!isAdmin) return;
      setStatus({ kind: "busy", msg: "Swapping..." });
      const vaultProgram = getVaultProgram(wallet as any);
      
      const sig = await vaultProgram.methods
        .swap(parseAmount(swapAmt), parseAmount(swapMinOut), swapAtoB)
        .accounts({
          admin: publicKey,
          vaultState: new PublicKey(CONFIG.vaultStatePda),
          tokenMint: new PublicKey(CONFIG.mintA),
          tokenBMint: new PublicKey(CONFIG.mintB),
          vaultTokenA: new PublicKey(CONFIG.vaultTokenA),
          vaultTokenB: new PublicKey(CONFIG.vaultTokenB),
          ammPool: new PublicKey(CONFIG.ammPoolPda),
          ammVaultA: new PublicKey(CONFIG.ammVaultA),
          ammVaultB: new PublicKey(CONFIG.ammVaultB),
          ammProgram: new PublicKey(CONFIG.ammProgramId),
          tokenProgram: TOKEN_PROGRAM_ID,
        } as any).signers([]).rpc();
        
      setStatus({ kind: "ok", msg: `✅ Swap успешен!`, sig });
      await refresh();
    } catch (e: any) {
      setStatus({ kind: "err", msg: `❌ ${e.message?.slice(0, 200) || e}` });
    }
  }

  async function doOpenPosition() {
    try {
      if (!isAdmin) return;
      setStatus({ kind: "busy", msg: "Opening position..." });
      const vaultProgram = getVaultProgram(wallet as any);
      
      const sig = await vaultProgram.methods
        .openAmmPosition(parseAmount(posAmtA), parseAmount(posAmtB), parseAmount(posMinLp))
        .accounts({
          admin: publicKey,
          vaultState: new PublicKey(CONFIG.vaultStatePda),
          tokenMint: new PublicKey(CONFIG.mintA),
          tokenBMint: new PublicKey(CONFIG.mintB),
          vaultTokenA: new PublicKey(CONFIG.vaultTokenA),
          vaultTokenB: new PublicKey(CONFIG.vaultTokenB),
          vaultLpAccount: new PublicKey(CONFIG.vaultLpAccount),
          ammPool: new PublicKey(CONFIG.ammPoolPda),
          ammVaultA: new PublicKey(CONFIG.ammVaultA),
          ammVaultB: new PublicKey(CONFIG.ammVaultB),
          ammLpMint: new PublicKey(CONFIG.ammLpMintPda),
          ammProgram: new PublicKey(CONFIG.ammProgramId),
          tokenProgram: TOKEN_PROGRAM_ID,
        } as any).signers([]).rpc();
        
      setStatus({ kind: "ok", msg: `✅ Позиция открыта!`, sig });
      await refresh();
    } catch (e: any) {
      setStatus({ kind: "err", msg: `❌ ${e.message?.slice(0, 200) || e}` });
    }
  }

  async function doClosePosition() {
    try {
      if (!isAdmin) return;
      setStatus({ kind: "busy", msg: "Closing position..." });
      const vaultProgram = getVaultProgram(wallet as any);
      
      const sig = await vaultProgram.methods
        .closeAmmPosition(parseAmount(closeMinA), parseAmount(closeMinB))
        .accounts({
          admin: publicKey,
          vaultState: new PublicKey(CONFIG.vaultStatePda),
          tokenMint: new PublicKey(CONFIG.mintA),
          tokenBMint: new PublicKey(CONFIG.mintB),
          vaultTokenA: new PublicKey(CONFIG.vaultTokenA),
          vaultTokenB: new PublicKey(CONFIG.vaultTokenB),
          vaultLpAccount: new PublicKey(CONFIG.vaultLpAccount),
          ammPool: new PublicKey(CONFIG.ammPoolPda),
          ammVaultA: new PublicKey(CONFIG.ammVaultA),
          ammVaultB: new PublicKey(CONFIG.ammVaultB),
          ammLpMint: new PublicKey(CONFIG.ammLpMintPda),
          ammProgram: new PublicKey(CONFIG.ammProgramId),
          tokenProgram: TOKEN_PROGRAM_ID,
        } as any).signers([]).rpc();
        
      setStatus({ kind: "ok", msg: `✅ Позиция закрыта!`, sig });
      await refresh();
    } catch (e: any) {
      setStatus({ kind: "err", msg: `❌ ${e.message?.slice(0, 200) || e}` });
    }
  }

  async function doCollect() {
    try {
      if (!isAdmin) return;
      setStatus({ kind: "busy", msg: "Collecting..." });
      const vaultProgram = getVaultProgram(wallet as any);
      
      const sig = await vaultProgram.methods
        .collectFees(parseAmount(collectLp))
        .accounts({
          admin: publicKey,
          vaultState: new PublicKey(CONFIG.vaultStatePda),
          tokenMint: new PublicKey(CONFIG.mintA),
          tokenBMint: new PublicKey(CONFIG.mintB),
          vaultTokenA: new PublicKey(CONFIG.vaultTokenA),
          vaultTokenB: new PublicKey(CONFIG.vaultTokenB),
          vaultLpAccount: new PublicKey(CONFIG.vaultLpAccount),
          ammPool: new PublicKey(CONFIG.ammPoolPda),
          ammVaultA: new PublicKey(CONFIG.ammVaultA),
          ammVaultB: new PublicKey(CONFIG.ammVaultB),
          ammLpMint: new PublicKey(CONFIG.ammLpMintPda),
          ammProgram: new PublicKey(CONFIG.ammProgramId),
          tokenProgram: TOKEN_PROGRAM_ID,
        } as any).signers([]).rpc();
        
      setStatus({ kind: "ok", msg: `✅ Комиссии собраны!`, sig });
      await refresh();
    } catch (e: any) {
      setStatus({ kind: "err", msg: `❌ ${e.message?.slice(0, 200) || e}` });
    }
  }

  return (
    <div style={{ padding: 24, fontFamily: "system-ui, sans-serif", maxWidth: 900, margin: "0 auto" }}>
      <h1 style={{ marginBottom: 8 }}>Liquidity Vault</h1>
      <p style={{ color: "#666", marginTop: 0 }}>Week 14 capstone · Localnet</p>
      <div style={{ marginBottom: 16 }}><WalletMultiButton /></div>

      {!connected && <p>Подключите Phantom (localnet)</p>}

      {connected && (
        <>
          <div style={{ background: "#f5f5f5", padding: 16, borderRadius: 8, marginBottom: 16 }}>
            <div><b>Кошелёк:</b> {publicKey?.toBase58().slice(0, 8)}...{publicKey?.toBase58().slice(-6)}</div>
            <div><b>SOL:</b> {solBal.toFixed(4)}</div>
            <div><b>Токены A:</b> {balA.toFixed(4)}</div>
            <div><b>Share-токены:</b> {balShares.toFixed(4)}</div>
            <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid #ddd" }}>
              <b>Vault:</b> tokens={vaultTotalTokens.toFixed(2)} · shares={vaultTotalShares.toFixed(2)}
              {" · "}
              <span style={{ color: positionOpen ? "#b45309" : "#15803d" }}>
                {positionOpen ? "позиция ОТКРЫТА" : "позиция закрыта"}
              </span>
            </div>
            <div style={{ marginTop: 4, fontSize: 12, color: "#666" }}>
              Роль: {isAdmin ? "ADMIN" : "user"}
            </div>
          </div>

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
            <button onClick={refresh} style={{ padding: "8px 16px" }}>🔄 Обновить</button>
            {isAdmin && <button onClick={doMintTest} style={{ padding: "8px 16px" }}>💰 Mint 100 токенов A</button>}
          </div>

          <Section title="💼 Deposit / Withdraw">
            <Row label="Deposit (A)">
              <input value={depositAmt} onChange={(e) => setDepositAmt(e.target.value)} style={inputStyle} />
              <button onClick={doDeposit} style={btnStyle}>Внести</button>
            </Row>
            <Row label="Withdraw (shares)">
              <input value={withdrawShares} onChange={(e) => setWithdrawShares(e.target.value)} style={inputStyle} />
              <button onClick={doWithdraw} style={btnStyle}>Вывести</button>
            </Row>
          </Section>

          {isAdmin && (
            <>
              <Section title="🔁 Admin: Swap (A↔B)">
                <Row label="Amount in">
                  <input value={swapAmt} onChange={(e) => setSwapAmt(e.target.value)} style={inputStyle} />
                </Row>
                <Row label="Min out">
                  <input value={swapMinOut} onChange={(e) => setSwapMinOut(e.target.value)} style={inputStyle} />
                </Row>
                <Row label="Direction">
                  <label><input type="checkbox" checked={swapAtoB} onChange={(e) => setSwapAtoB(e.target.checked)} /> A → B</label>
                </Row>
                <button onClick={doSwap} style={btnStyle}>Swap</button>
              </Section>

              <Section title="📈 Admin: Position">
                <Row label="Amount A">
                  <input value={posAmtA} onChange={(e) => setPosAmtA(e.target.value)} style={inputStyle} />
                </Row>
                <Row label="Amount B">
                  <input value={posAmtB} onChange={(e) => setPosAmtB(e.target.value)} style={inputStyle} />
                </Row>
                <Row label="Min LP">
                  <input value={posMinLp} onChange={(e) => setPosMinLp(e.target.value)} style={inputStyle} />
                </Row>
                <button onClick={doOpenPosition} style={btnStyle}>Open position</button>
              </Section>

              <Section title="📉 Admin: Close / Collect">
                <Row label="Min A">
                  <input value={closeMinA} onChange={(e) => setCloseMinA(e.target.value)} style={inputStyle} />
                </Row>
                <Row label="Min B">
                  <input value={closeMinB} onChange={(e) => setCloseMinB(e.target.value)} style={inputStyle} />
                </Row>
                <button onClick={doClosePosition} style={btnStyle}>Close position</button>
                <Row label="LP amount">
                  <input value={collectLp} onChange={(e) => setCollectLp(e.target.value)} style={inputStyle} />
                </Row>
                <button onClick={doCollect} style={btnStyle}>Collect fees</button>
              </Section>
            </>
          )}

          {status.msg && (
            <div style={{
              marginTop: 16, padding: 12, borderRadius: 6,
              background: status.kind === "err" ? "#fee" : status.kind === "ok" ? "#efe" : "#eef",
              color: status.kind === "err" ? "#900" : status.kind === "ok" ? "#060" : "#006",
              fontFamily: "monospace", fontSize: 13, wordBreak: "break-word",
            }}>
              <div>{status.msg}</div>
              {status.sig && (
                <div style={{ marginTop: 8 }}>
                  <a href={getExplorerLink(status.sig)} target="_blank" rel="noreferrer" style={{ color: "#006", textDecoration: "underline" }}>
                    🔍 Посмотреть в Explorer
                  </a>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = { padding: "6px 10px", fontSize: 14, width: 120, marginRight: 8 };
const btnStyle: React.CSSProperties = { padding: "8px 16px", cursor: "pointer", marginTop: 4 };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ border: "1px solid #ddd", borderRadius: 8, padding: 16, marginBottom: 16 }}>
      <h3 style={{ marginTop: 0, marginBottom: 12 }}>{title}</h3>
      {children}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ width: 120, fontSize: 13, color: "#444" }}>{label}:</span>
      {children}
    </div>
  );
}
