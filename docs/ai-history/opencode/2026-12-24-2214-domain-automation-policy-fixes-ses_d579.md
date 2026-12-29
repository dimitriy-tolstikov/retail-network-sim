# OpenCode: Domain: automation policy fixes

- Дата: 2026-12-24 22:14 (локальное время)
- Сессия: `ses_d579869f9ffeH2I4FdCIjKRect`
- Родительская сессия: `ses_d57b4049dffdn5bbyzsAWfeaDH`
- Источник: `~/.local/share/opencode/opencode.db`

> Текст пользователя и ответы ассистента приведены; вызовы инструментов
> сокращены. Reasoning модели и результаты инструментов не включены.

## 1. Пользователь

You are a subagent spawned by another session.
Контекст: репозиторий <repo>, симулятор розничной сети. TypeScript strict, Vitest, TDD обязателен. `domain/` без React. Параллельно другие субагенты правят другие файлы.

ТВОИ ФАЙЛЫ: `src/domain/automationPolicy.ts`, `src/domain/automation.ts`, `src/domain/types.ts`, `src/storage/validate.ts`, `src/domain/automationPolicy.test.ts`, `src/domain/automation.test.ts`, `src/storage/storage.test.ts`, `src/ui/screens/automation/AutomationOrderFields.tsx`.
Ничего вне списка не редактируй (особенно `demand.ts`, `simulate.ts`, `orders.ts`, `storage/persistence.ts`, README), не откатывай чужие изменения, `git add/commit` не делай.

ЗАДАЧИ:

1 (A-D4). `statsAvg` без истории продаж не заказывает.
`getAverageDailySales` при пустой истории возвращает 0, а fallback на спрос срабатывает только при `statsWindowDays === 0`. Проверено: пустая история + unlock'и `cond-days-cover`/`demand-analytics` → `{ shouldOrder: false, quantity: 0 }`. Нужно: пустая/короткая история → fallback на дневной спрос. Заодно в `automationPolicy.ts` используй `getDailyDemandForStore(state, storeId, productId)` вместо глобального `getDailyDemand`, где storeId доступен (сейчас `_storeId` игнорируется), чтобы пороги учитывали локацию. Добавь тесты.

2 (A-D9). ABC-уровень B недостижим.
`abcRankForProduct` возвращает только `A` или `C`, хотя `bCoverDays` есть. Сделай B достижимым: например, A = топ `topA`, B = следующие `topA`, C = остальные (задокументируй в комментарии), и `bCoverDays` должен применяться. Добавь тест с товаром среднего ранга.

3 (A-D10). Удалить мёртвое поле `storeCoverDayBonus` из `AutomationRule` (`types.ts`), нормализации (`validate.ts`) и всех тестовых фикстур в твоих файлах. В UI и других файлах ссылок нет (можешь перепроверить grep'ом, но чужие файлы не правь).

4 (A-D8). Дневной бюджет автозаказа.
`dailyBudgetCents` сейчас пересчитывается при каждом `runAutomation`, поэтому повторный вызов «Проверить сейчас» обходит бюджет; при нескольких правилах побеждает бюджет последнего правила. Нужно реальное ограничение за симуляционный день:
- Добавь в `SimulationState` опциональное поле учёта, например `automationBudget?: { day: number; spentByStoreCents: Record<StoreId, MoneyCents> }`.
- В `runAutomation` сбрасывай учёт при смене `state.day`, накапливай траты и не превышай бюджет.
- Определи и задокументируй, как складываются бюджеты нескольких правил (например, минимум по правилам на точку).
- Нормализация в `validate.ts` (добавь в `storage.test.ts` кейсы валидного/битого значения).
- Тесты: два запуска в один день не превышают бюджет; следующий день снова даёт бюджет; несколько правил не обходят друг друга.
- `simulate.ts` не трогай: учёт привязан к `state.day`, смена дня уже происходит там.

5 (A-E5, только твой файл). В `AutomationOrderFields.tsx` замени deprecated `InputNumber addonAfter` на актуальный API Ant Design 6 (`Space.Compact` или что рекомендуют типы). Поведение и доступные подписи сохрани; обнови/добавь тест, если он есть в твоих файлах.

Проверка: `npx vitest run src/domain/automationPolicy.test.ts src/domain/automation.test.ts src/storage/storage.test.ts --maxWorkers=1 --testTimeout=90000`. Не запускай весь suite и `npm run check`. Форматируй свои файлы `npx prettier --write <files>`. В отчёте: изменённые файлы, новые тесты, результаты, что осталось рискованным (особенно семантика бюджета).

## 2. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/automationPolicy.ts [completed]
- `read`: path=<repo>/src/domain/automation.ts [completed]
- `read`: path=<repo>/src/domain/types.ts [completed]

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/automationSalesStats.ts [completed]
- `read`: path=<repo>/src/domain/demand.ts [completed]
- `read`: path=<repo>/src/storage/validate.ts [completed]

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/automationPolicy.test.ts [completed]
- `read`: path=<repo>/src/domain/automation.test.ts [completed]

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/storage/storage.test.ts [completed]
- `read`: path=<repo>/src/test/fixtures.ts [completed]

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/screens/automation/AutomationOrderFields.tsx [completed]
- `glob`: pattern=src/ui/screens/automation/* [completed]

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `grep`: pattern=storeCoverDayBonus [completed]
- `grep`: pattern=AutomationOrderFields|addonAfter [completed]
- `read`: path=<repo>/package.json [completed]

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=ls node_modules/antd/es/input-number/ && sed -n '1,120p' node_modules/antd/es/input-number/index.d.ts workdir=<repo> [completed]
- `grep`: path=<repo>/node_modules/antd/es/input-number pattern=addonAfter [completed]

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `grep`: pattern=Space\.Compact [completed]
- `read`: path=<repo>/src/ui/numberFormat.ts [completed]

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=sed -n '130,210p' node_modules/antd/es/input-number/index.js workdir=<repo> [completed]
- `grep`: path=<repo>/src pattern=addonAfter|Compact [completed]

</details>

## 11. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/docs pattern=addonAfter|Space\.Compact [completed]
- `grep`: pattern=Порог остатка|Размер заказа|Запас в днях|AutomationOrderFields [completed]
- `websearch`: query=antd 6 InputNumber addonAfter deprecated Space.Compact migration example unit suffix [error]

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cat node_modules/antd/es/space/Addon.js 2>/dev/null; ls node_modules/antd/es/space/ workdir=<repo> [completed]
- `read`: path=<repo>/src/ui/screens/AutomationScreen.test.tsx [completed]

</details>

## 13. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=grep -rn "addonAfter" node_modules/antd/CHANGELOG* node_modules/antd/README* 2>/dev/null | head -20; ls node_modules/antd | head -30 workdir=<repo> [completed]
- `shell`: command=grep -rn "Space.Compact" node_modules/antd/es --include=*.js | grep -v "space/" | head -20 workdir=<repo> [completed]

</details>

## 14. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cat node_modules/antd/es/space/index.d.ts; cat node_modules/antd/es/space/Addon.d.ts workdir=<repo> [completed]

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=grep -n "Space" node_modules/antd/es/index.d.ts | head; grep -rn "addon" node_modules/antd/es/space/Compact.d.ts workdir=<repo> [completed]
- `read`: path=<repo>/src/domain/automationUnlocks.ts [completed]

</details>

## 16. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/cityMap.ts [completed]

</details>

## 17. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=sed -n '1,140p' "docs/plans/04-аудит-2026-12-24.md" workdir=<repo> [completed]

</details>

## 18. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/orders.ts [completed]
- `grep`: path=<repo>/src pattern=runAutomation|previewAutomation [completed]

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/simulate.ts [completed]

</details>

## 20. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cat node_modules/antd/es/space/index.js | tail -30; grep -rn "Addon" node_modules/antd/es/space/index.js workdir=<repo> [completed]

</details>

## 21. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/index.ts [completed]
- `read`: path=<repo>/src/storage/index.ts [completed]

</details>

## 22. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/adaptationConfig.ts [completed]

</details>

## 23. Ассистент

Now I have the full picture. Let me start with the TDD red phase: writing tests first.

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/automationPolicy.test.ts [completed]

</details>

## 24. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/automationPolicy.test.ts [completed]

</details>

## 25. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/automation.test.ts [completed]

</details>

## 26. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/storage.test.ts [completed]

</details>

## 27. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/storage.test.ts [completed]

</details>

## 28. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/domain/automationPolicy.test.ts src/domain/automation.test.ts src/storage/storage.test.ts --maxWorkers=1 --testTimeout=9… workdir=<repo> [completed]

</details>

## 29. Ассистент

Red phase confirmed: 18 failures. Now implementing. Starting with `types.ts`:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/types.ts [completed]

</details>

## 30. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/types.ts [completed]

</details>

## 31. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/types.ts [completed]

</details>

## 32. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/validate.ts [completed]

</details>

## 33. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/validate.ts [completed]

</details>

## 34. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/validate.ts [completed]

</details>

## 35. Ассистент

Now `automationPolicy.ts`:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/automationPolicy.ts [completed]

</details>

## 36. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/automationPolicy.ts [completed]

</details>

## 37. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/automationPolicy.ts [completed]

</details>

## 38. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/automationPolicy.ts [completed]

</details>

## 39. Ассистент

Now `automation.ts` for the daily budget:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/automation.ts [completed]

</details>

## 40. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/automation.ts [completed]

</details>

## 41. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/automation.ts [completed]

</details>

## 42. Ассистент

Now the UI file with `Space.Compact` + `Space.Addon` (the antd 6 replacement):

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/screens/automation/AutomationOrderFields.tsx [completed]

</details>

## 43. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/screens/automation/AutomationOrderFields.tsx [completed]

</details>

## 44. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/screens/automation/AutomationOrderFields.tsx [completed]

</details>

## 45. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/screens/automation/AutomationOrderFields.tsx [completed]

</details>

## 46. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/domain/automationPolicy.test.ts src/domain/automation.test.ts src/storage/storage.test.ts --maxWorkers=1 --testTimeout=9… workdir=<repo> [completed]

</details>

## 47. Ассистент

The existing daysCover test now correctly gets location-aware demand, but its stall store gets a real map position, so demand is no longer exactly 10. I'll make that test location-neutral (`stage: 'shop'`, no map position):

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/automationPolicy.test.ts [completed]

</details>

## 48. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/domain/automationPolicy.test.ts src/domain/automation.test.ts src/storage/storage.test.ts --maxWorkers=1 --testTimeout=9… workdir=<repo> [completed]

</details>

## 49. Ассистент

All green. Now formatting and a final consistency check:

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/domain/automationPolicy.ts src/domain/automation.ts src/domain/types.ts src/storage/validate.ts src/domain/automat… workdir=<repo> [completed]
- `grep`: path=<repo>/src pattern=storeCoverDayBonus|addonAfter [completed]

</details>

## 50. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/domain/automationPolicy.test.ts src/domain/automation.test.ts src/storage/storage.test.ts --maxWorkers=1 --testTimeout=9… workdir=<repo> [completed]
- `shell`: command=npx oxlint src/domain/automationPolicy.ts src/domain/automation.ts src/domain/types.ts src/storage/validate.ts src/domain/automationPolicy.… workdir=<repo> [completed]

</details>

## 51. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/automation.ts offset=69 limit=130 [completed]
- `read`: path=<repo>/src/domain/automationPolicy.ts offset=40 limit=130 [completed]

</details>

## 52. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=dailyBudgetCents [completed]

</details>

## 53. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/automation.ts [completed]
- `edit`: path=<repo>/src/domain/types.ts [completed]

</details>

## 54. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/domain/automation.ts src/domain/types.ts && npx vitest run src/domain/automationPolicy.test.ts src/domain/automati… workdir=<repo> [completed]

</details>

## 55. Ассистент

Let me sanity-check the UI change with the existing automation screen test (single file, not the suite):

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/ui/screens/AutomationScreen.test.tsx --maxWorkers=1 --testTimeout=120000 2>&1 | tail -30 workdir=<repo> [completed]

</details>

## 56. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=git diff --stat -- src/domain/automationPolicy.ts src/domain/automation.ts src/domain/types.ts src/storage/validate.ts src/domain/automatio… workdir=<repo> [completed]
- `read`: path=<repo>/src/ui/screens/automation/AutomationOrderFields.tsx [completed]

</details>

## 57. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=git diff -- src/domain/types.ts src/storage/validate.ts | head -150 workdir=<repo> [completed]

</details>

## 58. Ассистент

Готово. Отчёт по задачам:

## Изменённые файлы

| Файл | Изменения |
| --- | --- |
| `src/domain/types.ts` | Удалено `storeCoverDayBonus`; добавлен `AutomationBudget { day, spentByStoreCents }` и `SimulationState.automationBudget?`; задокументирована семантика `dailyBudgetCents` |
| `src/domain/automationPolicy.ts` | A-D4: `statsAvg` падает обратно на дневной спрос при пустой/короткой/нулевой истории; `daysCover`, `statsAvg`, `demandFactor` используют `getDailyDemandForStore`; A-D9: ABC-ранжирование с достижимым B |
| `src/domain/automation.ts` | A-D8: учёт дневного бюджета в `state.automationBudget`, сброс при смене `state.day`, накопление только успешных заказов, минимум бюджета по включённым правилам |
| `src/storage/validate.ts` | Нормализация `automationBudget`; удалена нормализация `storeCoverDayBonus` |
| `src/domain/automationPolicy.test.ts` | +8 тестов |
| `src/domain/automation.test.ts` | +3 теста бюджета |
| `src/storage/storage.test.ts` | +9 тестов (валидный ledger, отсутствие, 7 битых значений) |
| `src/ui/screens/automation/AutomationOrderFields.tsx` | A-E5: `addonAfter` → `Space.Compact` + `Space.Addon`; aria-label и подписи сохранены |

## Ключевые решения

- **A-D4**: среднее по продажам доверяется только при ≥ 3 записанных днях (`MIN_STATS_HISTORY_DAYS`); иначе — `getDailyDemandForStore`. Существующий daysCover-тест сделан location-нейтральным (`stage: 'shop'`), т.к. ларёк получает позицию на карте и локационный спрос больше не равен 10.
- **A-D9**: A = топ `topA`, B = следующие `topA`, C = остальные (задокументировано в коде). `abcTargets` включает A и B, `bCoverDays` реально применяется.
- **A-D8**: эффективный лимит на точку за день = **минимум** `dailyBudgetCents` среди включённых правил (порядок правил не важен, `onlyRuleIds` лимит не поднимает). Отключённые правила не участвуют.

## Проверка

- Обязательная команда: **3 файла, 131 тест — все прошли** (после prettier повторно).
- Дополнительно одиночно: `AutomationScreen.test.tsx` — 3/3 прошли (96 с), подтверждает, что `Space.Compact`/`Space.Addon` работает и aria-label на месте.
- `oxlint` по моим файлам — без замечаний. `prettier --write` выполнен.

## Риски / что осталось спорным

1. **Семантика бюджета**: учитываются только реально размещённые автозаказы; отмена/возврат pending-заказа не возвращает бюджет дня; ручные заказы не учитываются; если `budget-daily` куплен, но бюджет не задан, траты всё равно пишутся в ledger (добавление бюджета в тот же день увидит прошлые траты). Всё это задокументировано в коде.
2. `MIN_STATS_HISTORY_DAYS = 3` — продуктовое допущение; пока `salesRolling` пропускает дни без продаж (A-D3 ведёт другой поток), среднее может быть завышено.
3. ABC — простое деление по рангу выручки (не накопительная Парето-модель); B теперь занимает следующий `topA` SKU.
4. Старые сейвы со `storeCoverDayBonus` импортируются нормально: неизвестное поле просто игнорируется.
5. `Space.Addon` даёт штатный compact-вид antd 6, но визуально может чуть отличаться от legacy addon.

Коммиты не делал (по инструкции).

