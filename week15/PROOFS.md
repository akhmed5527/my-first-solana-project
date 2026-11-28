# Week 15 — доказательства работы (localnet)

## Транзакция mint / deposit

![Explorer localnet](./screenshots/02-explorer-tx.png)

- **Signature:** `4dX8Ai7CnBPgVnc48vXaEo8XRyrnD666SXPBuDSVhRdvd6JQaiWJVf9FRHtzotRvXmBAw6HKmFrCY76DcPEPMRgm`
- **Status:** Success, Finalized
- **Slot:** 24,709
- **Programs involved:** Compute Budget Program, Token Program (Mint To)
- **Проверка:** `solana confirm 4dX8Ai7CnBPgVnc48vXaEo8XRyrnD666SXPBuDSVhRdvd6JQaiWJVf9FRHtzotRvXmBAw6HKmFrCY76DcPEPMRgm -u localhost`

## Полный сценарий демо

| Шаг | Скриншот | Транзакция |
|---|---|---|
| Deposit 10 A | `01-deposit.png` | (sig) |
| Explorer (mint) | `02-explorer-tx.png` | `4dX8Ai7C...` |
| Swap 1 A → B | `03-swap.png` | (sig) |
| Open position 5+5 | `04-open-position.png` | (sig) |
| Withdraw blocked | `05-withdraw-blocked.png` | — |
| Collect fees LP=1 | `06-collect-fees.png` | (sig) |
| Close position | `07-close-position.png` | (sig) |
| Withdraw 5 shares | `08-withdraw.png` | (sig) |

## Логи валидатора

Запусти в отдельном терминале:
```bash
solana logs -u localhost
