# Week 15 — Demo Day (Liquidity Vault)

Формат: 5–7 минут + вопросы жюри. Сеть: **localnet** (devnet недоступен — публичный фаусет блокирует IP).

## Program IDs (localnet)
- Vault: `ABatkoJpEYR3sGBKeLf7aYZaKgBTtgvonxJNEM5MSm5q`
- AMM: `CP2fNTqk9F3D6jGrfuue67Rxf4zHGeJtxsHABnTgLBmk`

## Структура выступления

| Время | Блок | Что говорить / показывать |
|---|---|---|
| ~1 мин | Проблема | Управлять ликвидностью в DeFi сложно: следить за ценой, выбирать диапазон, ребалансировать. Пользователю нужен простой «внёс → заработал → вывел». |
| ~1 мин | Решение | Liquidity Vault: пользователь вносит токен A → получает share-токены. Админ управляет позицией в constant-product AMM (x×y=k), собирает комиссии. Пользователь сжигает share-токены и забирает долю. Только программа владеет средствами через PDA. |
| 3 мин | Live demo | См. сценарий ниже. |
| ~1 мин | Как устроено | Схема аккаунтов (vault_state, user_position, share_mint, vault_token_a/b, vault_lp_account, pool, lp_mint, vault_a/b). Транзакция в `solana logs -u localhost`. |
| ~30 сек | Что дальше | Авторебалансировка, интеграция Raydium CLMM на devnet, live-цена по WebSocket. |

## Live demo — пошаговый сценарий

**Подготовка (за 10 минут до выступления):**
1. `solana-test-validator` уже запущен (порт 9900 занят — это норма).
2. `solana program show ABatkoJpEYR3sGBKeLf7aYZaKgBTtgvonxJNEM5MSm5q -u localhost` → OK.
3. `solana program show CP2fNTqk9F3D6jGrfuue67Rxf4zHGeJtxsHABnTgLBmk -u localhost` → OK.
4. `cd ~/my-first-solana-project/app && npm run dev`.
5. Phantom → Localnet (`http://127.0.0.1:8899`).
6. `solana airdrop 100 -u localhost` (если баланс мал).
7. Прогнать сценарий один раз перед выступлением.

**Сценарий (на выступлении):**
1. Подключить Phantom (`EQQJ..mGdh`). Показать: SOL, токены A, share-токены, total в vault.
2. Deposit 10 A → статус `success`, ссылка на Explorer, балансы обновились.
3. Swap 1 A → B (admin) → резервы пула изменились (цена сдвинулась).
4. Open position 5 A + 5 B → «позиция открыта», Withdraw блокируется.
5. Попробовать Withdraw → ошибка `PositionOpen` (это правильно).
6. Collect fees (LP amount 1) → часть LP сожжена, A/B вернулись в vault.
7. Close position (min A=0, min B=0) → «позиция закрыта», Withdraw снова доступен.
8. Withdraw 5 share-токенов → токены A вернулись пользователю.

## Запасной план
- Записать видео демо заранее (`ffmpeg` или OBS).
- Если валидатор упадёт — перезапустить `solana-test-validator --reset`, передеплоить из `target/deploy/`.

## Вопросы жюри и ответы
- **Почему share-токенов меньше, чем внесено?** `total_tokens > total_shares` после комиссий, формула `shares = amount × total_shares ÷ total_tokens`.
- **Кто может распоряжаться средствами?** Только программа через PDA `vault_state`. У админа нет приватного ключа PDA.
- **Зачем `min_amount_out`?** Защита от slippage: если AMM вернёт меньше — транзакция откатится.
- **На чём vault зарабатывает?** Комиссия 0.3% в AMM увеличивает стоимость LP-токенов; при закрытии позиции vault получает больше, чем вложил.

## Пруфы для сдачи
- Скриншоты UI (deposit, swap, open, collect, close, withdraw) — в `week15/screenshots/`.
- `solana confirm <TX> -u localhost` для каждой транзакции.
- `solana logs -u localhost` — inner instructions (CPI).
