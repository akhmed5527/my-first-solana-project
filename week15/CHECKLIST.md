# Week 15 — чек-лист перед защитой

## Программа (localnet)
- [ ] `solana-test-validator` запущен
- [ ] Vault: `solana program show ABatkoJpEYR3sGBKeLf7aYZaKgBTtgvonxJNEM5MSm5q -u localhost`
- [ ] AMM: `solana program show CP2fNTqk9F3D6jGrfuue67Rxf4zHGeJtxsHABnTgLBmk -u localhost`
- [ ] `anchor test --validator legacy` проходит

## UI
- [ ] `npm run dev` в `app/` стартует без ошибок
- [ ] Phantom подключён к Localnet
- [ ] Балансы SOL / A / share отображаются
- [ ] Deposit работает, статус `success`, ссылка на Explorer есть
- [ ] Withdraw работает
- [ ] Admin Swap работает
- [ ] Open position / Close / Collect работают
- [ ] При открытой позиции Withdraw блокируется

## Репозиторий
- [ ] README в корне со схемой аккаунтов и ролями
- [ ] `week15/DEMO_DAY.md` запушен
- [ ] Нет ключей/seed-фраз: `git ls-files | grep -E "id.json|keypair|secret"`
- [ ] У каждого участника есть коммиты: `git log --format='%an' | sort -u`

## Demo Day
- [ ] Видео записано (запасной план)
- [ ] Сценарий прогнан дважды
- [ ] Демо-кошелёк пополнен
- [ ] Роли распределены (кто говорит, кто показывает)
