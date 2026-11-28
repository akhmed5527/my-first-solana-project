# Liquidity Vault & Custom AMM (Solana)

Сквозной учебный проект по курсу Solana (Недели 8-15). 
Включает в себя Vault с share-токенами и собственный Constant-Product AMM (x*y=k).

## Что делает проект
1. **Vault**: Принимает токены (A), выдает Share-токены. Администратор управляет средствами, размещая их в AMM-пуле для заработка на комиссиях. Пользователи могут выводить средства, сжигая Share-токены.
2. **AMM**: Собственная биржа на localnet (замена Raydium из-за ограничений devnet и SBPFv3). Позволяет добавлять ликвидность, делать swap, собирать комиссии и ребалансировать позицию.

## Структура репозитория
* `week8-vault-skeleton` — Каркас (PDA, VaultState, UserPosition)
* `week9-vault-deposit` — Депозит и расчет Share-токенов
* `week10-vault-withdraw` — Вывод через CPI (Burn + Transfer)
* `week11-simple-amm` — Собственный AMM (x*y=k)
* `week12-vault-swap` — CPI к AMM для обмена токенов
* `week13-vault-liquidity-position` — Открытие позиции, сбор комиссий, закрытие
* `app` — Веб-интерфейс (React + Vite + Phantom)

## Как запустить (Localnet)

### 1. Запуск валидатора
В первом терминале:
solana-test-validator

### 2. Запуск веб-интерфейса
Во втором терминале:
cd app
npm install
npm run dev

### 3. Настройка Phantom
1. Откройте Phantom -> Настройки -> Developer Settings -> Change Network -> Custom RPC.
2. Введите: http://127.0.0.1:8899
3. Импортируйте локальный кошелек.

## Program IDs (Localnet)
* **Vault**: `ABatkoJpEYR3sGBKeLf7aYZaKgBTtgvonxJNEM5MSm5q`
* **AMM**: `CP2fNTqk9F3D6jGrfuue67Rxf4zHGeJtxsHABnTgLBmk`

## Схема аккаунтов
* **VaultState** (PDA) — admin, mint A/B, share_mint, vault_token A/B, amm_pool, totals, position_open.
* **UserPosition** (PDA) — owner, amount, shares.
* **Pool** (PDA в AMM) — mint A/B, vault A/B, total_lp, fee_bps.

## Отклонения от методички
1. **Замена Raydium на AMM**: Из-за блокировки IP для получения SOL в devnet и проблем сборки Raydium SDK под SBPFv3 (валидатор 4.4.1).
2. **Localnet вместо Devnet**: Краны блокируют запросы с нашего IP. Все тесты и UI работают на локальном валидаторе.

## Вклад команды
* **[Ваше Имя]** — Разработка смарт-контрактов (Rust/Anchor), написание тестов, разработка веб-интерфейса (React), написание скриптов.