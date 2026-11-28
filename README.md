## Схема аккаунтов (localnet)

### Vault (week8_liquidity_vault)
| Аккаунт | Seeds | Owner / authority | Что хранит |
|---|---|---|---|
| vault_state | [b"vault_state", token_mint] | программа | authority, token_mint, token_b_mint, share_mint, vault_token_a, vault_token_b, amm_pool, total_tokens, total_shares, position_open, initial_a, initial_b, bump |
| user_position | [b"user_position", user] | программа | owner, amount, shares, bump |
| share_mint | SPL Mint | mint authority = vault_state PDA | share-токены |
| vault_token_a | SPL Token Account | owner = vault_state PDA | токены A |
| vault_token_b | SPL Token Account | owner = vault_state PDA | токены B |
| vault_lp_account | SPL Token Account | owner = vault_state PDA | LP-токены AMM |

### AMM (simple_amm)
| Аккаунт | Seeds | Owner / authority | Что хранит |
|---|---|---|---|
| pool | [b"pool", token_a_mint, token_b_mint] | программа | mint-ы, vault-ы, резервы, total_lp, fee_bps, bump |
| lp_mint | [b"lp_mint", pool] | mint authority = pool PDA | LP-токен |
| vault_a | [b"vault_a", pool] | owner = pool PDA | токены A |
| vault_b | [b"vault_b", pool] | owner = pool PDA | токены B |

## Распределение ролей (пример)
| Участник | Что сделал |
|---|---|
| (имя) | Программа Vault (недели 8–10), CPI, withdraw |
| (имя) | AMM (неделя 11), swap и позиция (недели 12–13) |
| (имя) | UI (неделя 14), хуки, README, Demo Day |

> Замени имена на реальных участников команды. У каждого должны быть коммиты в GitHub.

## Как получить ссылку на Explorer для localnet
Шаблон:
`https://explorer.solana.com/tx/<SIGNATURE>?cluster=custom&customUrl=http%3A%2F%2Flocalhost%3A8899`

Пример:
`https://explorer.solana.com/tx/2QC8Bk...?cluster=custom&customUrl=http%3A%2F%2Flocalhost%3A8899`

## Проверка перед сдачей (чек-лист недели 14)
- [x] Программа в localnet (Program ID: `ABatkoJpEYR3sGBKeLf7aYZaKgBTtgvonxJNEM5MSm5q`)
- [x] AMM в localnet (Program ID: `CP2fNTqk9F3D6jGrfuue67Rxf4zHGeJtxsHABnTgLBmk`)
- [x] UI: подключение Phantom, баланс, share-токены, Deposit, Withdraw
- [x] Админ-панель: Swap, Open position, Close, Collect fees
- [x] Статус транзакции и ссылка на Explorer (custom localnet)
- [x] В репозитории нет ключей и seed-фраз
- [ ] У каждого участника есть свои коммиты (проверить `git log --author=...`)
