# Cursor: Давай посмотрим на дерево улучшений в автоматике и переделаем его, нам нужно выкинуть все бесмысленные или малополезные улучшения, и сделать максимум по 2 в ширину на строке улучшения и спроектировать дерево так, чтобы у нас идёт вниз развитие и нет сложных линий, чтобы планировщик линий не тупил. Какой план ты можешь предложить ?

- Дата: 2026-12-19 02:07 (локальное время)
- Сессия: `59a66fc6-acca-4e6e-b5a6-7a8dafc837f9`
- Источник: `~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/59a66fc6-acca-4e6e-b5a6-7a8dafc837f9/59a66fc6-acca-4e6e-b5a6-7a8dafc837f9.jsonl`

> Текст пользователя и ответы ассистента приведены полностью; вызовы инструментов
> сокращены до имени и ключевых аргументов. Результаты инструментов не включены.

## 1. Пользователь

Давай посмотрим на дерево улучшений в автоматике и переделаем его, нам нужно выкинуть все бесмысленные или малополезные улучшения, и сделать максимум по 2 в ширину на строке улучшения и спроектировать дерево так, чтобы у нас идёт вниз развитие и нет сложных линий, чтобы планировщик линий не тупил. Какой план ты можешь предложить ?

## 2. Ассистент

Изучаю текущее дерево улучшений автоматики и его отрисовку.

<details><summary>Инструменты</summary>

- `Grep`: pattern=upgrade|улучшен|automation.*tree|skill.*tree glob=**/*.{ts,tsx}
- `Glob`: glob_pattern=**/*autom*
- `Glob`: glob_pattern=**/*upgrade*

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/automationUnlockCatalog.ts
- `Read`: path=<repo>/src/domain/automationUnlocks.ts limit=200
- `Read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts offset=820 limit=120

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts limit=100
- `Grep`: pattern=GRAPH|layer|ORDER|PURCHASABLE glob=**/automationUpgradeGraphLayout.ts
- `Grep`: pattern=hasAutomationUnlock|automationUnlock glob=**/*.{ts,tsx}

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: pattern=template-presets|multi-policy|priority-queue|preview-dry|log-detail|exclude-list glob=**/*
- `Read`: path=<repo>/src/domain/automationPolicy.ts limit=180

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: pattern=priority-queue|template-presets|budget-daily glob=**/*
- `Read`: path=<repo>/src/domain/automation.ts offset=70 limit=100

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: pattern=priority glob=**/*
- `Shell`: command=cd <repo> && node -e " const { AUTOMATION_UNLOCKS } = require('./dist-none'); " 2>/dev/null || npx t… description=Compute upgrade tree layers via tsx

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.test.ts limit=80

</details>

## 9. Ассистент

## Что сейчас ломает картинку

Сейчас **24 покупаемых** узла, слои считаются автоматически по `requires` (максимальная глубина от родителей):

| Слой | Узлов | Проблема |
|------|-------|----------|
| 0 | 1 | ок |
| 1 | **8** | при 3 в ряд — 3 подряда + веер от `auto-core` |
| 2 | 6 | в т.ч. **`scope-full-catalog`** с **двумя родителями** |
| 3 | 6 | снова переполнение |
| 4 | 3 | |

Единственное ребро с «перепрыгиванием» слоя: `auto-core → scope-full-catalog` (плюс `scope-stall-five`). Для планировщика проводов это худший случай: bus, gutter, crossing minimizer.

`UPGRADE_NODES_PER_ROW = 3` в `automationUpgradeGraphLayout.ts`.

---

## Аудит полезности

**Можно выкинуть (нет эффекта в домене/UI):**

- **`priority-queue`** — только в каталоге, в `automation.ts` / политиках не используется.
- **`template-presets`** — то же самое.

**Слабая «платность» / дубли UX (кандидаты на слияние или бесплатность):**

- **`log-detail`** — только подробнее текст в логах; для симулятора полезно, но не обязательно отдельной покупкой.
- **`preview-dry`** — кнопка пробного прогона; можно объединить с журналом в один модуль **«Диагностика»** (`preview-dry` + `log-detail` в одном unlock или один новый id).
- **`multi-policy-merge`** — одна строка дедупликации при нескольких правилах; разумно **включить при `auto-slot-3+`** или в «второй слот», а не отдельная ветка от core.

**Оставить как несущие механику:**

- Слоты: `auto-core` → `auto-slot-2` → `3` → `5` → `10`
- Действия: `act-fill-to`, `cond-days-cover`, `param-from-demand`
- Охват: `scope-stall-five` → `scope-full-catalog` → `exclude-list`
- Сеть: `scope-per-store` → `scope-store-override`, `adapt-boost`
- Аналитика: `stats-window-7` → `stats-window-30` → `tier-abc` (или сжать 7+30 в одну ступень «окно статистики» с внутренним апгрейдом — по желанию)
- Операции: `cond-pending`, `budget-daily`

Итого целевой размер: **~14–16 покупаемых** узлов вместо 24.

---

## Целевая форма графа (правила для layout)

1. **Не больше 2 узлов на depth-layer** (не подряд, а на слой) — тогда `UPGRADE_NODES_PER_ROW = 2` и слой = одна строка без sub-row.
2. **Ровно один родитель** у каждого узла (кроме корня) — никаких `requires: ['a','b']`.
3. **Только смежные слои** — родитель всегда на `layer - 1` (никаких skip-edge).
4. **Две параллельные колонки** («ёмкость» слева, «логика заказа» справа), сходятся внизу только если нужно — лучше **не сходить**: две независимые лестницы от layer 1.

Черновик (L = слой, max 2 в строке):

```
L0                    [ Модуль автозаказа ]

L1    [ 2-й слот ]              [ Довести до уровня ]

L2    [ 3-й слот ]              [ Запас в днях ]

L3    [ 5-й слот ]              [ Порог из спроса ]

L4    [ 10-й слот ]             [ Учёт в пути ]        (или pending выше — по вкусу)

L5    [ Пакет «весь ларёк» ]    [ Статистика 7 дн ]

L6    [ Весь каталог ]          [ Статистика 30 дн ]   ← только scope-stall-five, без dual-parent

L7    [ Исключения ]            [ Классы ABC ]

L8    [ Лимит автозаказа ]      [ Связка с адаптацией ]

L9    [ По магазинам ]          [ Диагностика ]        ← merge preview + log

L10                   [ Разные цели по точкам ]       ← один узел в центре или пара с пустым местом
```

Слоты и «умный заказ» не пересекаются по проводам: слева только `slot-*`, справа только механика — **почти все рёбра вертикальные в своей колонке**.

`scope-full-catalog` → `requires: ['scope-stall-five']` (core уже подразумевается цепочкой stall-five).

---

## План работ (этапы)

### 1. Домен и каталог (`automationUnlockCatalog.ts`)

- Удалить id **`priority-queue`**, **`template-presets`**; почистить типы, тесты, сохранения (миграция: купленные id просто игнорировать).
- Пересобрать **`requires`** под схему выше; проверить `minStage` / цены.
- Опционально: один unlock **«Диагностика»** с `isUnlockGranted` для обоих флагов preview+log (или оставить старые id невидимыми bundled).

### 2. Инварианты графа (новый тест в `domain` или рядом с layout)

- `purchasable` узлов ≤ 16;
- на каждом вычисленном layer ≤ 2 id;
- у каждого `requires.length ≤ 1`;
- нет рёбер с `childLayer - parentLayer > 1`.

Так дерево не «раздуется» снова без явного решения.

### 3. Layout (`automationUpgradeGraphLayout.ts`)

- `UPGRADE_NODES_PER_ROW = 2`.
- При желании: **явный порядок в слое** (`graphOrder?: number` в def или отдельная карта `LAYER_PLACEMENT: Record<layer, [left?, right?]>`), чтобы левая колонка всегда слоты, правая — логика — и не полагаться на barycenter/crossing heuristic.
- После упрощения графа можно **урезать** часть эвристик маршрутизации (отдельный рефакторинг, не обязателен в первом PR).

### 4. Миграция сохранений (`storage/`)

- Старые `automationUnlocks`: удалённые id выкидывать;
- merged unlocks: если был `preview-dry` или `log-detail` → выдать новый id;
- `multi-policy-merge` → если куплен, замапить на бесплатный флаг или на ближайший слот.

### 5. UI и тесты

- Прогнать `automationUpgradeGraphLayout.test.ts` (провода, пересечения) — при 2 колонках должно стать стабильнее.
- `automationUnlocks.test.ts`, `AutomationUpgradeTree.test.tsx`, сценарии `AutomationScreen`.

### 6. Баланс

- Пересмотреть цены после сокращения дерева (часть «мелочи» ушла в bundle/slot).

---

## Решения, которые стоит зафиксировать до кода

1. **Диагностика**: один модуль или оставить два, но на одном слое справа?
2. **Статистика**: два узла (7 → 30) или один «окно 30 дн» сразу после days-cover?
3. **`multi-policy-merge`**: бесплатно с 3-го слота или удалить и всегда дедуплицировать?
4. **Две колонки строго** или иногда один узел по центру на широких этапах (larёk → shop)?

Если ок с направлением (выкинуть мёртвые, ~15 узлов, 2 колонки, single-parent), следующий шаг — зафиксировать таблицу `id → requires → layer → колонка` и идти по TDD: сначала тест инвариантов графа, потом правка каталога и `UPGRADE_NODES_PER_ROW`. Могу набросать финальную таблицу под твои ответы на четыре пункта выше.

## 10. Пользователь

Давай переделаем логику автоматизации и апгрейдов. Путь у нас будет базовый модуль "1С: Автоматизация", от которого можно будет докупать апгрейды, память серверу (по умолчанию 3 правила, потом 5, потом 10, потом 20), и тп, и сделай меньше улучшений, но чтобы они были осмысленные и меняли геймплей.

## 11. Ассистент

Переделываем автоматизацию и дерево апгрейдов: сначала изучу текущую реализацию целиком.

<details><summary>Инструменты</summary>

- `Grep`: pattern=auto-core|auto-slot|AutomationUnlock glob=**/*
- `Read`: path=<repo>/src/domain/automationUnlocks.test.ts
- `Glob`: glob_pattern=**/storage/**

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/storage/persistence.ts
- `Read`: path=<repo>/src/ui/screens/AutomationScreen.tsx limit=120
- `Read`: path=<repo>/src/test/fixtures.ts limit=80

</details>

## 13. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/storage/validate.ts
- `Read`: path=<repo>/src/domain/automationPolicy.ts offset=170
- `Read`: path=<repo>/src/ui/screens/AutomationScreen.tsx offset=140 limit=100
- `Read`: path=<repo>/src/ui/screens/AutomationScreen.tsx offset=630 limit=60

</details>

## 14. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/storage/constants.ts
- `Read`: path=<repo>/src/ui/components/AutomationUpgradeTree.tsx
- `Grep`: pattern=exclude-list|scope-store-override|adapt-boost|preview-dry|log-detail|multi-policy|stats-window|param-from-demand|auto-core|auto-slot glob=**/*

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/automation.test.ts offset=165 limit=50
- `Read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.test.ts offset=80 limit=200

</details>

## 16. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/automation.ts limit=70
- `Read`: path=<repo>/src/ui/screens/AutomationScreen.tsx offset=280 limit=40
- `Read`: path=<repo>/src/ui/screens/AutomationScreen.test.tsx offset=90 limit=30

</details>

## 17. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: pattern=excludeProduct glob=**/*

</details>

## 18. Ассистент

Реализуем новый каталог, миграцию и обновления по TDD.

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/domain/automationUnlockMigration.test.ts
- `Write`: path=<repo>/src/domain/automationUnlockCatalog.test.ts

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/domain/automationUnlockMigration.ts
- `Write`: path=<repo>/src/domain/automationUnlockCatalog.ts
- `Write`: path=<repo>/src/domain/automationUnlocks.ts

</details>

## 20. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/automationUnlockMigration.test.ts
- `StrReplace`: path=<repo>/src/storage/validate.ts
- `StrReplace`: path=<repo>/src/storage/validate.ts
- `StrReplace`: path=<repo>/src/domain/automationPolicy.ts
- `StrReplace`: path=<repo>/src/domain/automationPolicy.ts
- `StrReplace`: path=<repo>/src/domain/automationPolicy.ts
- `StrReplace`: path=<repo>/src/domain/automationPolicy.ts
- `StrReplace`: path=<repo>/src/domain/automation.ts
- `StrReplace`: path=<repo>/src/domain/automation.ts
- `StrReplace`: path=<repo>/src/domain/automation.ts
- `StrReplace`: path=<repo>/src/domain/automation.ts

</details>

## 21. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: pattern=auto-core glob=**/*
- `StrReplace`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts
- `Read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts offset=295 limit=20

</details>

## 22. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/automation.ts
- `StrReplace`: path=<repo>/src/domain/automation.ts
- `StrReplace`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts
- `Write`: path=<repo>/src/domain/automationUnlocks.test.ts
- `StrReplace`: path=<repo>/src/ui/screens/AutomationScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/AutomationScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/AutomationScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/AutomationScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/AutomationScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/AutomationScreen.tsx
- `StrReplace`: path=<repo>/src/ui/components/AutomationUpgradeTree.tsx
- `StrReplace`: path=<repo>/src/ui/components/AutomationUpgradeTree.tsx

</details>

## 23. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/automationPolicy.test.ts
- `StrReplace`: path=<repo>/src/domain/automationPolicy.test.ts
- `StrReplace`: path=<repo>/src/domain/automation.test.ts
- `StrReplace`: path=<repo>/src/domain/automation.test.ts
- `StrReplace`: path=<repo>/src/domain/automation.test.ts
- `StrReplace`: path=<repo>/src/domain/automation.test.ts
- `StrReplace`: path=<repo>/src/domain/simulate.test.ts
- `StrReplace`: path=<repo>/src/ui/screens/AutomationScreen.test.tsx
- `StrReplace`: path=<repo>/src/ui/screens/AutomationScreen.test.tsx
- `StrReplace`: path=<repo>/src/ui/screens/AutomationScreen.test.tsx
- `StrReplace`: path=<repo>/src/ui/components/AutomationUpgradeTree.test.tsx
- `StrReplace`: path=<repo>/src/ui/components/AutomationUpgradeTree.test.tsx
- `StrReplace`: path=<repo>/src/ui/components/AutomationUpgradeTree.test.tsx
- `StrReplace`: path=<repo>/src/ui/components/AutomationUpgradeTree.test.tsx

</details>

## 24. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: pattern=auto-core glob=**/*
- `StrReplace`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.test.ts
- `StrReplace`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.test.ts
- `StrReplace`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.test.ts
- `StrReplace`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.test.ts
- `StrReplace`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.test.ts
- `StrReplace`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.test.ts

</details>

## 25. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/AutomationUpgradeTree.test.tsx
- `Read`: path=<repo>/src/storage/storage.test.ts limit=80

</details>

## 26. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/components/AutomationUpgradeTree.test.tsx
- `StrReplace`: path=<repo>/src/ui/components/AutomationUpgradeTree.test.tsx
- `StrReplace`: path=<repo>/src/ui/components/AutomationUpgradeTree.test.tsx
- `Read`: path=<repo>/src/storage/storage.test.ts offset=180

</details>

## 27. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: pattern=слот|автозаказ|auto-core glob=**/*
- `StrReplace`: path=<repo>/src/storage/storage.test.ts
- `Shell`: command=cd <repo> && npm run check description=Run full typecheck, lint, format, tests

</details>

## 28. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/automationUnlockMigration.ts
- `StrReplace`: path=<repo>/src/domain/automationUnlockMigration.ts

</details>

## 29. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/automationUnlockMigration.ts
- `Shell`: command=cd <repo> && npm run check description=Re-run full check after TS fix

</details>

## 30. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/automationPolicy.ts offset=33 limit=85

</details>

## 31. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/automationPolicy.ts
- `StrReplace`: path=<repo>/src/domain/automationPolicy.ts
- `StrReplace`: path=<repo>/src/domain/automationPolicy.ts
- `Shell`: command=cd <repo> && npm run check description=Run full check after policy fix

</details>

## 32. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && npx prettier --write src/domain/automationUnlock*.ts src/domain/automationPolicy.ts src… description=Format changed files and run full check

</details>

## 33. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && npx prettier --write src/ui/components/SimulationToolbar.tsx src/ui/components/StatusBa… description=Format unrelated files blocking check, re-run check

</details>

## 34. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/storage/storage.test.ts
- `Shell`: command=cd <repo> && npm run test -- src/storage/storage.test.ts description=Re-run storage tests

</details>

## 35. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && git add src/domain/automationUnlockCatalog.ts src/domain/automationUnlockCatalog.test.t… description=Commit automation redesign changes

</details>

## 36. Ассистент

Кратко, что сделано.

## База: **1С: Автоматизация** (`onec-core`)
- **3 правила** сразу (было 1 слот).
- В комплекте: один товар, порог остатка, фиксированный заказ.
- Подробный журнал, пробный прогон, слияние конфликтов правил — **без отдельной покупки**.

## Память сервера (левая колонка)
| Модуль | Лимит правил |
|--------|----------------|
| база | 3 |
| Память сервера: 5 правил | 5 |
| … 10 правил | 10 |
| … 20 правил | 20 |

## Логика заказов (правая колонка, цепочка)
1. Довести до уровня  
2. Учёт в пути  
3. Пакет «весь ларёк»  
4. Запас в днях  
5. **Планирование по продажам** — один модуль вместо статистики 7/30 дн и «порога из спроса» (окно 14 дней)  
6. Весь каталог этапа  
7. Классы ABC  
8. Лимит автозаказа в день  
9. Правила по магазинам  
10. Связка с адаптацией спроса  

**14 покупаемых** узлов вместо 24; в layout **не больше 2 на строку**, у каждого **один родитель** — провода проще.

## Убрано как бесполезное / мёртвое
Приоритеты, шаблоны политик, отдельные «пробный прогон» и «подробный журнал», слияние конфликтов, исключения, разные цели по точкам.

## Миграция сохранений
При load/import старые id (`auto-core`, `auto-slot-*`, `stats-window-*` и т.д.) нормализуются в новую схему.

`npm run check` проходит. Локальный коммит: `feat: дерево 1С автоматизации с памятью сервера`.

Если нужно — подправим цены, порядок ветки «логика» или вернём отдельный unlock под что-то из выкинутого.

