# OpenCode: Учёт: сверка, налоги, итоги

- Дата: 2026-12-23 18:08 (локальное время)
- Сессия: `ses_d5c8d3491ffeJ3BPJ1QIUsCo3S`
- Родительская сессия: `ses_d5cb863c4ffegmSWwrVIK08cae`
- Источник: `~/.local/share/opencode/opencode.db`

> Текст пользователя и ответы ассистента приведены; вызовы инструментов
> сокращены. Reasoning модели и результаты инструментов не включены.

## 1. Пользователь

You are a subagent spawned by another session.
Ты работаешь в репозитории <repo> (TypeScript strict, React 19, Vite, Ant Design, Vitest, TDD). Прочитай AGENTS.md и docs/plans/03-backlog-после-аудита.md (раздел P1, пункты 1, 3, 4).

Это ПАРАЛЛЕЛЬНАЯ ВОЛНА: в том же рабочем дереве одновременно работают другие агенты над другими файлами.

ЖЁСТКИЕ ОГРАНИЧЕНИЯ
- Меняй ТОЛЬКО файлы из своего списка ниже.
- НЕ запускай git (никаких add/commit/checkout/stash/restore).
- НЕ запускай `npm run check`, `npm run build`, `npm install`.
- Запускай только точечные тесты: `npx vitest run <свои test-файлы>`.
- TDD: сначала падающий тест, потом минимальный код.
- Если нужен файл вне списка — остановись и напиши об этом в отчёте, не редактируй его.

ТВОИ ФАЙЛЫ
src/domain/types.ts
src/domain/operations.ts
src/domain/orders.ts
src/domain/totals.ts
src/domain/operationHistory.ts
src/domain/initialState.ts
src/domain/index.ts
src/domain/inflation.ts (grantDebugCompanyCash)
src/storage/validate.ts
src/storage/constants.ts
src/storage/storage.test.ts
src/ui/screens/TotalsScreen.tsx
Тесты: src/domain/operations.test.ts, orders.test.ts, totals.test.ts, operationHistory.test.ts, initialState.test.ts, inflation.test.ts + новые при необходимости.

НЕ ТРОГАЙ: simulate.ts, demand.ts, rent.ts, automation.ts, OperationsScreen.tsx, AdaptationScreen.tsx, ui/constants.ts, SimulatorShell.tsx, AnalyticsScreen.tsx, vite.config.ts, package.json, README.md, docs/.

ЗАДАЧИ
1) Честная сверка касс. Сейчас reconcileCompanyCash/reconcileOwnerCash вычисляют начальный остаток из факта, поэтому ok всегда true. Добавь в SimulationState ОПЦИОНАЛЬНЫЙ якорь учёта (например cashLedger с opening и archived-эффектами для компании и владельца), инициализируй его в createInitialState, обновляй archived-эффекты при обрезке операций в pruneOperations, и считай expected = opening + archived + Σ эффектов сохранённых операций. Сравнивай с companyCashCents/ownerCashCents. Для легаси-состояний без якоря (и после чит-начислений, которые нельзя проверить) возвращай честный статус «нельзя проверить», а не зелёный ok. Расширь тип результата (например verifiable: boolean), обнови UI. grantDebugCompanyCash не должен притворяться проверяемым: помечай сверку как непроверяемую или веди явный manual-adjustment.
2) Налог и пошлина в операциях. SaleOperation: добавь taxCents (gross − net). OrderOperation: добавь dutyCents (сумма пошлины сверх базовой себестоимости). unitPriceCents остаётся ценой до налога, totalRevenueCents — после. PeriodTotals: добавь grossRevenueCents, taxCents, dutyCents (supplyCostCents оставь полной суммой заказа или раздели база/пошлина — реши и задокументируй в коде). Обнови companyCashEffect при необходимости.
3) TotalsScreen: фильтр периода (DatePicker.RangePicker или эквивалент) и фильтр по магазину, строки «Налог», «Пошлина», честные статусы сверки компании и владельца (ok / расхождение / нельзя проверить). Адаптивная вёрстка.
4) Совместимость хранения: если добавляешь поля схемы, подними STORAGE_SCHEMA_VERSION (сейчас 4) и добавь старые версии в SUPPORTED_SCHEMA_VERSIONS; normalize/validate новые поля. Не ломай импорт старых сейвов.

ПРОВЕРКА
npx prettier --write по своим изменённым файлам; npx vitest run по своим тестам. Полный check сделает оркестратор.

ОТЧЁТ (кратко): что изменено по файлам, какие тесты запущены и результат, какие изменения схемы/документации нужны снаружи, предложенное сообщение коммита.

## 2. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/AGENTS.md [completed]
- `read`: path=<repo>/docs/plans/03-backlog-после-аудита.md [completed]

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/types.ts [completed]
- `read`: path=<repo>/src/domain/totals.ts [completed]
- `read`: path=<repo>/src/domain/operations.ts [completed]
- `read`: path=<repo>/src/domain/orders.ts [completed]

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/operationHistory.ts [completed]
- `read`: path=<repo>/src/domain/initialState.ts [completed]
- `read`: path=<repo>/src/domain/index.ts [completed]
- `read`: path=<repo>/src/domain/inflation.ts [completed]

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/storage/validate.ts [completed]
- `read`: path=<repo>/src/storage/constants.ts [completed]
- `read`: path=<repo>/src/ui/screens/TotalsScreen.tsx [completed]

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/totals.test.ts [completed]
- `read`: path=<repo>/src/domain/operations.test.ts [completed]
- `read`: path=<repo>/src/domain/operationHistory.test.ts [completed]

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/orders.test.ts [completed]
- `read`: path=<repo>/src/domain/initialState.test.ts [completed]
- `read`: path=<repo>/src/domain/inflation.test.ts [completed]

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=reconcileCompanyCash|reconcileOwnerCash|reconcileStoreCash|CashReconciliation|PeriodTotals|computePeriodTotals limit=100 [completed]
- `read`: path=<repo>/src/test/fixtures.ts [completed]
- `read`: path=<repo>/src/domain/adaptationConfig.ts [completed]
- `read`: path=<repo>/src/domain/companyCash.ts [completed]

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/storage/storage.test.ts [completed]
- `read`: path=<repo>/src/storage/persistence.ts [completed]
- `grep`: path=<repo>/src pattern=pruneOperations|MAX_OPERATIONS [completed]

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=type: 'sale'|type: 'order' limit=100 [completed]
- `read`: path=<repo>/src/domain/simulate.ts [completed]
- `read`: path=<repo>/src/domain/rent.ts [completed]

</details>

## 11. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src/domain pattern=companyCashCents\s*:|adjustCompanyCash|ownerCashCents\s*: limit=100 [completed]

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/cityMap.ts offset=330 limit=80 [completed]
- `read`: path=<repo>/src/domain/stages.ts offset=150 limit=140 [completed]
- `read`: path=<repo>/src/domain/warehouse.ts offset=20 limit=60 [completed]

</details>

## 13. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=operations\.(filter|slice|splice)|operations: \[\.\.\.|operations: operations limit=100 [completed]

</details>

## 14. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=unitCostCents|PendingOrder limit=200 [completed]

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/package.json [completed]
- `read`: path=<repo>/src/ui/screens/types.ts [completed]
- `read`: path=<repo>/src/ui/constants.ts [completed]
- `read`: path=<repo>/src/domain/economy.ts [completed]

</details>

## 16. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/automation.ts offset=100 limit=140 [completed]
- `read`: path=<repo>/src/storage/types.ts [completed]
- `read`: path=<repo>/src/storage/index.ts [completed]

</details>

## 17. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/app/useSimulationState.ts [completed]
- `grep`: path=<repo>/src pattern=grantDebugCompanyCash|cashLedger [completed]

</details>

## 18. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/app/App.tsx [completed]
- `read`: path=<repo>/src/test/render.tsx [completed]

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=STORAGE_SCHEMA_VERSION|version: 4|version: 3|version: 2 limit=100 [completed]
- `grep`: path=<repo>/README.md pattern=schema|верси|v4|v3|v2 limit=50 [completed]

</details>

## 20. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/money.ts [completed]
- `read`: path=<repo>/src/domain/demand.ts limit=40 [completed]
- `read`: path=<repo>/vitest.config.ts [completed]

</details>

## 21. Ассистент

Now I have the full picture. Let me start with TDD: write failing tests first. I'll begin with `totals.test.ts`.

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/totals.test.ts [completed]

</details>

## 22. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/totals.test.ts [completed]

</details>

## 23. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/totals.test.ts [completed]

</details>

## 24. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/totals.test.ts offset=230 [completed]

</details>

## 25. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/totals.test.ts [completed]

</details>

## 26. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/operations.test.ts [completed]

</details>

## 27. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/operations.test.ts [completed]

</details>

## 28. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/orders.test.ts [completed]

</details>

## 29. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/orders.test.ts [completed]

</details>

## 30. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/orders.test.ts [completed]

</details>

## 31. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/operationHistory.test.ts [completed]

</details>

## 32. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/operationHistory.test.ts [completed]

</details>

## 33. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/initialState.test.ts [completed]

</details>

## 34. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/initialState.test.ts [completed]

</details>

## 35. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/inflation.test.ts [completed]

</details>

## 36. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/inflation.test.ts [completed]

</details>

## 37. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/storage.test.ts [completed]

</details>

## 38. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/storage.test.ts [completed]

</details>

## 39. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/storage/storage.test.ts offset=210 limit=45 [completed]

</details>

## 40. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/storage.test.ts [completed]

</details>

## 41. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/storage.test.ts [completed]

</details>

## 42. Ассистент

Tests are written. Running them now to confirm Red before implementing:

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/domain/totals.test.ts src/domain/operations.test.ts src/domain/orders.test.ts src/domain/operationHistory.test.ts src/do… workdir=<repo> [completed]

</details>

## 43. Ассистент

Red confirmed (24 failing). One of my new expectations was wrong: with duty, the pending unit cost is 7 700, so the rewritten total is 30 800, not 28 000. Fixing the test, then implementing.

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/orders.test.ts [completed]

</details>

## 44. Ассистент

Now implementing. First `types.ts`:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/types.ts [completed]

</details>

## 45. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/types.ts [completed]

</details>

## 46. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/types.ts [completed]

</details>

## 47. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/types.ts [completed]

</details>

## 48. Ассистент

Now `totals.ts`:

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/domain/totals.ts [completed]

</details>

## 49. Ассистент

`operations.ts`:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/operations.ts [completed]

</details>

## 50. Ассистент

`orders.ts`:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/orders.ts [completed]

</details>

## 51. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/orders.ts [completed]

</details>

## 52. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/orders.ts [completed]

</details>

## 53. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/orders.ts [completed]

</details>

## 54. Ассистент

`operationHistory.ts`:

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/domain/operationHistory.ts [completed]

</details>

## 55. Ассистент

`initialState.ts`:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/initialState.ts [completed]

</details>

## 56. Ассистент

`inflation.ts`:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/inflation.ts [completed]

</details>

## 57. Ассистент

`storage/constants.ts` and `validate.ts`:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/constants.ts [completed]

</details>

## 58. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/validate.ts [completed]

</details>

## 59. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/validate.ts [completed]

</details>

## 60. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/validate.ts [completed]

</details>

## 61. Ассистент

Now the UI. Let me check the exact antd v6 RangePicker typings first so the screen passes typecheck:

<details><summary>Инструменты</summary>

- `shell`: command=ls node_modules/antd/es/date-picker/ && sed -n '1,80p' node_modules/antd/es/date-picker/generatePicker/interface.d.ts 2>/dev/null | head -80 workdir=<repo> [completed]

</details>

## 62. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=grep -n "RangePickerProps\|RangeValueType\|onChange" node_modules/@rc-component/picker/lib/interface.d.ts | head -30; grep -n "RangePickerP… workdir=<repo> [completed]

</details>

## 63. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=grep -rn "RangePickerProps\|RangeValueType\|NoUndefinedRangeValueType" node_modules/@rc-component/picker/lib/PickerInput/RangePicker.d.ts n… workdir=<repo> [completed]

</details>

## 64. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/screens/TotalsScreen.tsx [completed]

</details>

## 65. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/domain/totals.test.ts src/domain/operations.test.ts src/domain/orders.test.ts src/domain/operationHistory.test.ts src/do… workdir=<repo> [completed]

</details>

## 66. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/totals.test.ts [completed]

</details>

## 67. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/totals.test.ts [completed]

</details>

## 68. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/domain/totals.test.ts src/domain/operations.test.ts src/domain/orders.test.ts src/domain/operationHistory.test.ts src/do… workdir=<repo> [completed]

</details>

## 69. Ассистент

All 76 targeted tests pass. Now let me check for regressions in other test files that assert on full operation objects (since new fields are now present):

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=operations(\[0\]|\.at\(-1\))?\)\.toEqual|operations\)\.toEqual|operation\)\.toEqual limit=50 [completed]
- `grep`: path=<repo>/src pattern=cashLedger|reconcileCompanyCash|reconcileOwnerCash limit=50 [completed]

</details>

## 70. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=createInitialState limit=50 [completed]

</details>

## 71. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/cityMap.ts offset=403 limit=25 [completed]
- `read`: path=<repo>/src/domain/orders.ts offset=115 limit=120 [completed]

</details>

## 72. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/storage/validate.ts offset=130 limit=130 [completed]

</details>

## 73. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/domain/types.ts src/domain/operations.ts src/domain/orders.ts src/domain/totals.ts src/domain/operationHistory.ts … workdir=<repo> [completed]

</details>

## 74. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=grep -n "description\|title" node_modules/antd/es/alert/Alert.d.ts | head -20; grep -n "Flex" node_modules/antd/es/index.d.ts | head -5 workdir=<repo> [completed]

</details>

## 75. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/domain/totals.test.ts src/domain/operations.test.ts src/domain/orders.test.ts src/domain/operationHistory.test.ts src/do… workdir=<repo> [completed]

</details>

## 76. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=sed -n '1,15p' node_modules/@rc-component/picker/lib/PickerInput/RangePicker.d.ts workdir=<repo> [completed]

</details>

## 77. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/automation.test.ts offset=130 limit=40 [completed]
- `read`: path=<repo>/src/domain/demand.test.ts offset=120 limit=40 [completed]

</details>

## 78. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/screens/TotalsScreen.tsx [completed]

</details>

## 79. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=TotalsScreen [completed]
- `grep`: path=<repo>/src pattern=PeriodTotals|grossRevenueCents|dutyCents|taxCents limit=100 [completed]

</details>

## 80. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=toMatchSnapshot|toEqual\(createInitialState|toStrictEqual\(createInitialState [completed]
- `glob`: pattern=src/app/*.test.* [completed]

</details>

## 81. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/app/useSimulationState.test.ts [completed]

</details>

## 82. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/totals.ts offset=140 limit=120 [completed]
- `read`: path=<repo>/src/domain/orders.ts offset=235 limit=90 [completed]

</details>

## 83. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cat tsconfig.json tsconfig.app.json 2>/dev/null workdir=<repo> [completed]

</details>

## 84. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=from 'dayjs'|<Flex limit=30 [completed]

</details>

## 85. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=Сверка счёта компании|Сверка средств владельца|Итоги за весь период|Сверка счёта limit=30 [completed]
- `grep`: path=<repo>/src/app/App.test.tsx pattern=Сверка|Отчёты|totals limit=30 [completed]

</details>

## 86. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/app/App.test.tsx [completed]

</details>

## 87. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/screens/TotalsScreen.tsx [completed]

</details>

## 88. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/ui/screens/TotalsScreen.tsx && npx vitest run src/domain/totals.test.ts src/domain/operations.test.ts src/domain/o… workdir=<repo> [completed]

</details>

## 89. Ассистент

Let me add one integration test for the save→prune→load→reconcile path in `storage.test.ts`:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/storage.test.ts [completed]

</details>

## 90. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/storage.test.ts [completed]

</details>

## 91. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/storage/storage.test.ts && npx vitest run src/storage/storage.test.ts workdir=<repo> [completed]

</details>

## 92. Ассистент

Final run of all my test files together:

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/domain/totals.test.ts src/domain/operations.test.ts src/domain/orders.test.ts src/domain/operationHistory.test.ts src/do… workdir=<repo> [completed]

</details>

## 93. Ассистент

## Отчёт

### Что изменено по файлам

**Домен**
- `src/domain/types.ts` — новые типы `CashLedger` / `CashLedgerAccount` (opening, archived-эффект, manual-adjustment для компании и владельца); опциональное поле `SimulationState.cashLedger`; `SaleOperation.taxCents?`; `OrderOperation.dutyCents?`. Поля операций опциональны ради совместимости с легаси-сейвами и тестами вне моего списка ( normalization делает импорт).
- `src/domain/operations.ts` — `applySale` пишет `taxCents = gross − net`; `unitPriceCents` остаётся ценой до налога, `totalRevenueCents` — после.
- `src/domain/orders.ts` — `placeOrder` пишет `dutyCents = (landed − базовая себестоимость) × qty`; при изменении ожидающей поставки пошлина пересчитывается пропорционально, а `pending.totalCostCents` теперь согласован с суммой order-операций (раньше при уменьшении брался `unitCost × qty`, что могло расходиться с фактическим возвратом).
- `src/domain/totals.ts` — `PeriodTotals` дополнен `grossRevenueCents`, `taxCents`, `dutyCents`; `supplyCostCents` оставлен полной суммой заказа (пошлина — разбивка внутри, это задокументировано в коде); фильтр по магазину 4-м аргументом `computePeriodTotals`; `ownerCashEffect`; честная сверка: `expected = opening + archived + manual + Σ эффектов сохранённых операций`, в результате `verifiable`, `archivedEffectsCents`, `manualAdjustmentsCents`, `differenceCents`.
- `src/domain/operationHistory.ts` — `pruneOperations` переносит эффекты выброшенных операций в `cashLedger`; для легаси-состояния без якоря ledger не выдумывается.
- `src/domain/initialState.ts` — стартовый ledger: компания = `STALL_STARTING_CASH_CENTS`, владелец = 0.
- `src/domain/inflation.ts` — `grantDebugCompanyCash` пишет чит-начисление в `manualAdjustmentCents` (выбран явный manual-adjustment вместо «непроверяемо»); легаси-состояние без ledger остаётся непроверяемым.
- `src/domain/index.ts` — правок не потребовалось.

**Хранение**
- `src/storage/constants.ts` — `STORAGE_SCHEMA_VERSION` 4 → 5.
- `src/storage/validate.ts` — поддержка v2–v5; нормализация `cashLedger` (с понятными ошибками на битые поля) и новых полей операций: sale `taxCents` выводится как gross − net, order `dutyCents` у легаси = 0 (пошлина в старых заказах уже зашита в `unitCostCents` и не восстановима из-за инфляции).

**UI**
- `src/ui/screens/TotalsScreen.tsx` — RangePicker периода, Select точки, сброс фильтров; карточки «Выручка до/после налога», «Налог», «Пошлина», остальные статьи; сверки компании и владельца с тремя статусами: ок / расхождение / нельзя проверить (+ показ опорного остатка, свёрнутой истории, ручной корректировки и расхождения); адаптивная сетка `xs/sm/md/lg` и подпись об ограничении истории.

**Тесты (TDD: сначала падающие, затем код)**
- `totals.test.ts` (13), `operations.test.ts` (6), `orders.test.ts` (17), `operationHistory.test.ts` (5), `initialState.test.ts` (7), `inflation.test.ts` (10), `storage.test.ts` (19).

### Проверка
- `npx prettier --write` по всем изменённым файлам.
- `npx vitest run` по своим 7 тест-файлам: **7 файлов, 77 тестов — все зелёные**.
- `git` не запускался (по ограничению волны), коммит не делал.

### Что нужно снаружи
- `README.md` (~строка 139): версия схемы теперь `5`, поддержаны v2–v5; описать `cashLedger`, `taxCents`, `dutyCents` и что `supplyCostCents` включает пошлину.
- `docs/plans/03-backlog-после-аудита.md`: можно отметить P1 пп. 1, 3, 4 (docs мне трогать нельзя).
- Полный `npm run check` / `npm run build` — за оркестратором.

### Предлагаемое сообщение коммита
```
feat(domain): honest cash reconciliation and tax/duty breakdown

- add optional cashLedger anchor (opening, archived effects, manual
  adjustments); archive pruned operation effects; report legacy saves
  as unverifiable instead of a fake ok
- record sale tax and order duty on operations, expose gross revenue,
  tax and duty in period totals with period/store filtering
- show tax/duty rows and honest reconciliation statuses on TotalsScreen
- bump storage schema to v5 and normalize cashLedger/tax/duty for
  v2-v5 saves
```

## 94. Пользователь

Продолжаем твою работу по учёту. Все текущие тесты зелёные, интеграция прошла.

Осталось закрыть пункт бэклога «Отчёты: разбивка по точкам и SKU, сравнение периодов» в части SKU.

ЖЁСТКИЕ ОГРАНИЧЕНИЯ
- Меняй ТОЛЬКО: src/domain/totals.ts, src/domain/totals.test.ts, src/ui/screens/TotalsScreen.tsx, src/ui/screens/TotalsScreen.test.tsx.
- НЕ запускай git, `npm run check`, `npm run build`, `npm install`.
- Точечные тесты: `npx vitest run src/domain/totals.test.ts src/ui/screens/TotalsScreen.test.tsx`.
- TDD: сначала тест.

ЗАДАЧА
1) Добавь в totals.ts функцию разбивки по товарам за период/точку, например `computeProductPeriodTotals(state, fromIso?, toIso?, storeId?): ProductPeriodTotals[]`, где по каждому productId: unitsSold, grossRevenueCents, netRevenueCents, taxCents, orderCostCents, dutyCents, orderUnits. Операции без productId (аренда и т.п.) не входят. Отсортируй по netRevenueCents убыванию, затем по orderCostCents.
2) На TotalsScreen добавь компактную таблицу «По товарам за период» под KPI: товар, продано шт., выручка до/после налога, налог, закупка, пошлина. Учитывай уже выбранные период и точку. Пустое состояние — «Нет операций по товарам за период». Адаптивность через DataTable или Table с scroll.
3) Если просто: покажи сравнение с предыдущим периодом равной длины для выручки после налога (например «к прошлому периоду: +12%»). Если это усложняет UI или тесты — не делай и напиши в отчёте.
4) Тесты: агрегация по SKU, фильтры периода/точки, сортировка, пустой период, отображение таблицы в UI.

ПРОВЕРКА
npx prettier --write по своим файлам; точечные тесты. Полный check сделает оркестратор.

ОТЧЁТ: что добавлено, тесты и результат, предложение коммита.

## 95. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/totals.ts [completed]
- `read`: path=<repo>/src/domain/totals.test.ts [completed]
- `glob`: pattern=src/ui/screens/TotalsScreen.test.tsx [completed]
- `glob`: pattern=src/ui/components/DataTable.tsx [completed]

</details>

## 96. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/screens/TotalsScreen.test.tsx [completed]
- `read`: path=<repo>/src/ui/components/DataTable.tsx [completed]
- `read`: path=<repo>/src/ui/screens/TotalsScreen.tsx [completed]

</details>

## 97. Ассистент

Both files exist and are in scope. I'll do TDD: first the domain tests for the SKU breakdown, then the UI tests, then implementation.

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/totals.test.ts [completed]

</details>

## 98. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/totals.test.ts [completed]

</details>

## 99. Ассистент

Now the domain implementation in `totals.ts`:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/totals.ts [completed]

</details>

## 100. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/totals.ts [completed]

</details>

## 101. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/domain/totals.ts [completed]

</details>

## 102. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/domain/totals.test.ts workdir=<repo> [completed]

</details>

## 103. Ассистент

Now the UI tests (Red before UI changes):

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/screens/TotalsScreen.test.tsx [completed]

</details>

## 104. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/screens/TotalsScreen.test.tsx [completed]

</details>

## 105. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/ui/screens/TotalsScreen.test.tsx workdir=<repo> [completed]

</details>

## 106. Ассистент

Red confirmed for all 4 new UI tests. Now implementing the screen:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/screens/TotalsScreen.tsx [completed]

</details>

## 107. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/screens/TotalsScreen.tsx [completed]

</details>

## 108. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/screens/TotalsScreen.tsx [completed]

</details>

## 109. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/domain/totals.ts src/domain/totals.test.ts src/ui/screens/TotalsScreen.tsx src/ui/screens/TotalsScreen.test.tsx &&… workdir=<repo> [completed]

</details>

## 110. Ассистент

The only failure is the pre-existing KPI helper: the new table header "Выручка до налога" collides with the KPI card title. I own this test file, so I'll scope the helper to statistic titles:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/screens/TotalsScreen.test.tsx [completed]

</details>

## 111. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/ui/screens/TotalsScreen.test.tsx && npx vitest run src/ui/screens/TotalsScreen.test.tsx src/domain/totals.test.ts workdir=<repo> [completed]

</details>

## 112. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/screens/TotalsScreen.tsx [completed]

</details>

## 113. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/ui/screens/TotalsScreen.tsx && npx vitest run src/domain/totals.test.ts src/ui/screens/TotalsScreen.test.tsx workdir=<repo> [completed]

</details>

## 114. Ассистент

## Отчёт

### Что добавлено

**`src/domain/totals.ts`**
- Новый тип `ProductPeriodTotals` (`productId`, `unitsSold`, `grossRevenueCents`, `netRevenueCents`, `taxCents`, `orderCostCents`, `dutyCents`, `orderUnits`).
- `computeProductPeriodTotals(state, fromIso?, toIso?, storeId?)`:
  - учитывает только операции с товаром и деньгами — `sale` и `order`; аренда, вывод, хранение, списания, поставки не входят;
  - использует общий фильтр периода/точки (`isInPeriod` + `storeId`);
  - налог берётся из `taxCents` операции, для легаси-операций выводится как `gross − net`;
  - сортировка: `netRevenueCents` по убыванию → `orderCostCents` по убыванию → `productId` для детерминизма.

**`src/ui/screens/TotalsScreen.tsx`**
- Под KPI-карточками — компактная таблица «По товарам за период» на `DataTable` (горизонтальный скролл, `minScrollWidth=760`): товар (имя из каталога, иначе id), продано шт., выручка до/после налога, налог, закупка, пошлина. Учитывает уже выбранные период и точку. Пустое состояние — «Нет операций по товарам за период».
- Сравнение с предыдущим периодом равной длины (пункт 3 сделан): при выбранном периоде показывается «Выручка после налога к прошлому периоду: +50%» (или «нет базы для сравнения», если в прошлом периоде нулевая выручка). Учитывает фильтр по точке.

**Тесты**
- `src/domain/totals.test.ts` — агрегация по SKU, разделение налога и пошлины, фильтры периода/точки, сортировка с тай-брейкером, пустой период.
- `src/ui/screens/TotalsScreen.test.tsx` — отображение таблицы, пустое состояние, влияние фильтра точки на таблицу, сравнение периодов; хелпер KPI-карточек уточнён, чтобы заголовки таблицы не конфликтовали с карточками.

### Проверка
- `npx prettier --write` по всем четырём файлам.
- `npx vitest run src/domain/totals.test.ts src/ui/screens/TotalsScreen.test.tsx` → **2 файла, 28 тестов, все зелёные** (18 domain + 10 UI).
- Git не запускался, коммит не делал.

### Предложение коммита
```
feat(totals): per-SKU breakdown and previous-period comparison

- add computeProductPeriodTotals with period/store filters, tax and
  duty split, sorted by net revenue then order cost
- render compact "По товарам за период" table on TotalsScreen with
  empty state and horizontal scroll
- show net revenue change against the previous equal-length period
- cover aggregation, filters, sorting and UI states with tests
```

