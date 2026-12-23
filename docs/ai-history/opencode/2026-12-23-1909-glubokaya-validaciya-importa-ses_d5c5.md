# OpenCode: Глубокая валидация импорта

- Дата: 2026-12-23 19:09 (локальное время)
- Сессия: `ses_d5c563ebfffeVjxf4U1ImYS7BK`
- Родительская сессия: `ses_d5cb863c4ffegmSWwrVIK08cae`
- Источник: `~/.local/share/opencode/opencode.db`

> Текст пользователя и ответы ассистента приведены; вызовы инструментов
> сокращены. Reasoning модели и результаты инструментов не включены.

## 1. Пользователь

You are a subagent spawned by another session.
Ты работаешь в репозитории <repo> (TypeScript strict, React 19, Vite, Vitest, TDD). Прочитай AGENTS.md и docs/plans/03-backlog-после-аудита.md (P1 пункт 7 «Глубокая валидация импорта»).

Это ПАРАЛЛЕЛЬНАЯ ВОЛНА: другие агенты одновременно правят другие файлы.

ЖЁСТКИЕ ОГРАНИЧЕНИЯ
- Меняй ТОЛЬКО: src/storage/validate.ts, src/storage/storage.test.ts и, при необходимости, НОВЫЕ модули в src/storage/.
- НЕ трогай src/storage/persistence.ts, src/storage/constants.ts, домен, UI, package.json.
- НЕ запускай git, `npm run check`, `npm run build`, `npm install`.
- Точечный тест: `npx vitest run src/storage/storage.test.ts`.
- TDD: сначала падающие тесты.
- Если нужен файл вне зоны — опиши в отчёте.

ЗАДАЧА
parseSimulationState сейчас кастует catalog, operations, pendingOrders, cityMap и карты adaptation без проверки полей. Сделай глубокую валидацию и нормализацию:
- catalog: id/name строки, costCents/priceCents конечные положительные числа, shelfLifeDays опционален и положителен.
- operations: известный type, id/storeId/createdAt, числовые суммы и количества конечны; для order/supply/sale/withdraw/rent/storage/upgrade/register/store_open/automation_unlock проверить обязательные поля; неизвестные типы отвергать с понятной ошибкой.
- pendingOrders: id/storeId/productId, quantity целое > 0, unitCost/totalCost конечны, placedOnDay/arriveOnDay целые.
- cityMap: width/height положительные, competitors массив с валидными полями, cells (если есть) длиной width×height и только известные CityCellKind, districts/layoutVariant опциональны; битые данные отвергать или нормализовать.
- adaptation: demandMultipliers/baselineDemand/marketPriceCents — числовые конечные значения; economy уже нормализуется.
- salesRolling: массивы конечных неотрицательных чисел; dailyRevenueHistory: day/revenue/unitsSold конечны.
- automationRules: id/productId строки, minStock/orderQty конечны, enabled boolean; битые правила лучше отфильтровать с предупреждением? Реши: отвергать или нормализовать, но не пропускай NaN.
- cashLedger уже нормализуется в validate.ts — не ломай.
НЕ добавляй внешних зависимостей (без zod). Сохрани совместимость v2–v5 и понятные русские/английские сообщения об ошибках.

ТЕСТЫ
Добавь в storage.test.ts: валидный старый сейв по-прежнему загружается; битый catalog/operation/pendingOrder/cityMap/adaptation/salesRolling отвергается с ошибкой; NaN/Infinity/отрицательные значения; envelope и raw state.

ПРОВЕРКА
npx prettier --write по своим файлам; npx vitest run src/storage/storage.test.ts. Полный check сделает оркестратор.

ОТЧЁТ: что нормализуется, что отвергается, тесты и результат, предложение коммита.

## 2. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/docs/plans/03-backlog-после-аудита.md [completed]
- `read`: path=<repo>/src/storage/validate.ts [completed]
- `read`: path=<repo>/src/storage/storage.test.ts [completed]
- `read`: path=<repo>/src/storage/persistence.ts [completed]

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/types.ts [completed]
- `read`: path=<repo>/src/domain/cityMap.ts [completed]

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/test/fixtures.ts [completed]
- `read`: path=<repo>/src/storage/index.ts [completed]
- `grep`: path=<repo>/src/domain/cityLayout.ts pattern=export function ensureCityLayout|export function getCityCellKind|export const CITY_MAP_WIDTH|CITY_CELL_KINDS|export function isCityCellKind [completed]

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src/domain/cityLayout.ts pattern=^export (function|const|type|interface) [completed]
- `read`: path=<repo>/src/domain/adaptationConfig.ts [completed]

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=parseSimulationState|parseStoredPayload [completed]
- `read`: path=<repo>/src/domain/operationHistory.ts [completed]
- `grep`: path=<repo>/src/domain/demand.ts pattern=ensureAdaptationMarketPrices [completed]

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/demand.ts offset=225 limit=40 [completed]
- `grep`: path=<repo>/src/domain/cityLayout/generate.ts pattern=export function ensureCityLayout [completed]

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src/domain pattern=function ensureCityLayout [completed]
- `grep`: path=<repo>/src/domain pattern=CITY_CELL_KINDS|CityCellKind\[\] [completed]

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/cityLayout/ensure.ts [completed]

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src/domain pattern=enabled: [completed]
- `grep`: path=<repo>/src pattern=salesRolling|dailyRevenueHistory limit=60 [completed]

</details>

## 11. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src/domain pattern=createdAt: limit=40 [completed]
- `read`: path=<repo>/src/domain/initialState.ts [completed]

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/orders.ts offset=130 limit=260 [completed]

</details>

## 13. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=Invalid simulation state|Invalid stored payload|importStateJson\( [completed]
- `grep`: path=<repo>/src pattern=from '@/storage/validate'|from './validate' [completed]

</details>

## 14. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/totals.ts limit=120 [completed]

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/automationUnlockMigration.ts [completed]
- `grep`: path=<repo>/src/domain/economy.ts pattern=CITY_MAP_WIDTH|CITY_MAP_HEIGHT [completed]

</details>

## 16. Ассистент

Now I have the full picture. Let me start with the failing tests (TDD), appending deep-validation cases to `storage.test.ts`.

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/storage.test.ts [completed]

</details>

## 17. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/storage/storage.test.ts [completed]

</details>

## 18. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/storage/storage.test.ts 2>&1 | tail -60 workdir=<repo> [completed]

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/storage/storage.test.ts --reporter=verbose 2>&1 | grep -E '^\s*(✓|×|✗|❯)' | head -120 workdir=<repo> [completed]

</details>

## 20. Ассистент

All existing tests pass; the new ones are red as expected. Now the implementation:

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/storage/validate.ts [completed]

</details>

## 21. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/storage/storage.test.ts 2>&1 | tail -40 workdir=<repo> [completed]

</details>

## 22. Ассистент

All 91 tests pass. Now formatting and typecheck:

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/storage/validate.ts src/storage/storage.test.ts workdir=<repo> [completed]
- `shell`: command=npx tsc --noEmit -p tsconfig.json 2>&1 | grep -E 'src/storage/' || true workdir=<repo> [completed]

</details>

## 23. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/storage/storage.test.ts 2>&1 | tail -8 workdir=<repo> [completed]
- `shell`: command=npx oxlint src/storage/validate.ts src/storage/storage.test.ts 2>&1 | tail -20 workdir=<repo> [completed]

</details>

## 24. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=wc -l src/storage/validate.ts src/storage/storage.test.ts workdir=<repo> [completed]
- `read`: path=<repo>/src/storage/validate.ts offset=520 limit=160 [completed]

</details>

## 25. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=loadState|saveState|importStateJson|exportStateJson [completed]

</details>

## 26. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/app/useSimulationState.test.ts offset=110 limit=90 [completed]

</details>

## 27. Ассистент

Готово. Итоговый статус: `npx vitest run src/storage/storage.test.ts` — **91 тест, все зелёные**; `npx tsc --noEmit` по `src/storage/` без ошибок; `npx oxlint` по обоим файлам без замечаний; оба файла прогнаны через Prettier.

## Отчёт

### Изменённые файлы
- `src/storage/validate.ts` — глубокая валидация/нормализация.
- `src/storage/storage.test.ts` — +66 тестов (новый блок `deep import validation`).
- Новые модули не понадобились; файлы вне зоны не трогал.

### Что нормализуется
- **catalog**: `shelfLifeDays` приводится к целому ≥ 1 (если задан и положителен).
- **operations**: для `sale` без `taxCents` налог выводится как `unitPrice × quantity − totalRevenue`; для `order` без `dutyCents` подставляется 0 (как и раньше).
- **adaptation**: отсутствующие `demandMultipliers`/`baselineDemand`/`marketPriceCents` → `{}`; `economy` по-прежнему через `normalizeAdaptationEconomy`.
- **automationRules**: отсутствующие `scope` → `single`, `orderMode` → `fixed` (прежнее поведение).
- **cityMap**: отсутствующие `competitors` → `[]`; `cells`/`districts`/`layoutVariant`/`mapCreated` опциональны; legacy-карта без `cells` дальше дозаполняется `ensureCityMap`/`ensureCityLayout` (проверено тестом: `classic`, `cells` = width×height, `mapCreated: true`).
- **Прочее**: отсутствующие `pendingOrders`/`salesRolling`/`dailyRevenueHistory`/`automationRules` → пустые значения; `day`, `cashRegisters`, `automationUnlocks` нормализуются как раньше; `cashLedger` и `resolveCompanyCashCents` не менял.

### Что отвергается (с понятной ошибкой и путём поля)
- **catalog**: `id`/`name` не строки; `costCents`/`priceCents` не конечные или ≤ 0; `shelfLifeDays` ≤ 0/NaN.
- **operations**: неизвестный `type` (сообщение перечисляет допустимые и показывает полученное значение); отсутствие `id`/`storeId`/`createdAt`; нечисловые/нефинитные/отрицательные суммы и количества. Обязательные поля проверяются по каждому типу: `order` (`pendingOrderId` и др.), `supply`, `sale`, `withdraw`, `rent`, `storage`, `upgrade` (валидные `fromStage`/`toStage`), `register`, `store_open` (`position`), `automation_unlock` (`unlockId`), а также `automation` и `writeoff`.
- **pendingOrders**: не массив; `id/storeId/productId` не строки; `quantity` не целое ≤ 0; нефинитные `unitCostCents`/`totalCostCents`; нецелые/нефинитные `placedOnDay`/`arriveOnDay`.
- **cityMap**: не объект; `width`/`height` не целые ≥ 1; `competitors` не массив; битые поля конкурента (позиция, карта цен, оценка выручки); `cells` неверной длины или с неизвестным `CityCellKind`; неизвестный `layoutVariant`/`zone`; не-булев `mapCreated`.
- **adaptation**: карты не объекты; `demandMultipliers` ≤ 0/нефинитные; `baselineDemand`/`marketPriceCents` отрицательные/нефинитные/не числовые.
- **salesRolling**: значение не массив; элементы не конечные или отрицательные.
- **dailyRevenueHistory**: не массив; `day` не целое, `revenueCents`/`unitsSold` нефинитные или отрицательные.
- **automationRules**: не массив; `id/productId` не строки; `minStock/orderQty` нефинитные или отрицательные; `enabled` не boolean; неизвестный `scope`/`orderMode`; нефинитные опциональные числа (`targetStock`, `coverDays`, `demandFactor`, `dailyBudgetCents`, `adaptBoostExtraDays`, `abc.*`, `storeCoverDayBonus.*`).

**Решение по битым правилам автоматизации**: отвергать, а не фильтровать. Причина: у импорта нет канала предупреждений, и тихая потеря правила скрыла бы порчу данных; индексированная ошибка (`automationRules[2].minStock must be a finite number`) позволяет быстро починить JSON. NaN/Infinity не проходят ни в одном поле.

### Тесты
- Валидный legacy v2-сейв (per-store cash, legacy `stock`, sale без `taxCents`) по-прежнему загружается.
- Таблицы кейсов на каждый тип сущности: битые поля, NaN/Infinity/отрицательные значения (для NaN/Infinity — прямой вызов `parseSimulationState`, т.к. JSON их не представляет; через `importStateJson` — `null`/строки).
- Envelope и raw state валидируются одинаково; `loadState` возвращает `null` для повреждённого сохранения.
- Валидная операция каждого из 12 типов принимается; legacy-карта без опциональных полей нормализуется.

### Предложение коммита
```
fix(storage): deep-validate catalog, operations, pending orders, city map, adaptation and automation rules on import
```
(локальный коммит не делал — в рамках параллельной волны git запрещён; оркестратор коммитит после сведения изменений.)

