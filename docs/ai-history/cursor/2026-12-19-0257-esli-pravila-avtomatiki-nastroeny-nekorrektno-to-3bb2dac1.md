# Cursor: Если правила автоматики настроены некорректно, то какие негативные последствия будут для магазина ?

- Дата: 2026-12-19 02:57 (локальное время)
- Сессия: `3bb2dac1-f8b0-49a6-b945-e5986dc6ab1b`
- Источник: `~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/3bb2dac1-f8b0-49a6-b945-e5986dc6ab1b/3bb2dac1-f8b0-49a6-b945-e5986dc6ab1b.jsonl`

> Текст пользователя и ответы ассистента приведены полностью; вызовы инструментов
> сокращены до имени и ключевых аргументов. Результаты инструментов не включены.

## 1. Пользователь

Если правила автоматики настроены некорректно, то какие негативные последствия будут для магазина ?

## 2. Ассистент

Изучаю, как в проекте устроена автоматика и что происходит при некорректных правилах.

<details><summary>Инструменты</summary>

- `Grep`: path=<repo> pattern=автомат|auto.*order|automation
- `Glob`: glob_pattern=**/domain/**/*.ts target_directory=<repo>

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/automationPolicy.ts
- `Read`: path=<repo>/src/domain/automation.ts limit=200
- `Grep`: path=<repo> pattern=некоррект|ошибк|negative|consequence

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/automation.ts offset=200
- `Read`: path=<repo>/src/domain/automation.test.ts limit=150
- `Grep`: path=<repo>/src/domain pattern=runAutomation|INSUFFICIENT|cash glob=**/automation*

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/automation.test.ts offset=150
- `Grep`: path=<repo>/docs pattern=minStock|orderQty|dailyBudget|fillTo|stockout
- `Grep`: path=<repo> pattern=автозаказ|автоматик glob=**/*.{md,tsx}

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/simulate.ts limit=80
- `Grep`: path=<repo>/src/domain/automationPolicy.test.ts pattern=budget|INSUFFICIENT|sell
- `Grep`: path=<repo> pattern=dailyBudget

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=<repo>/src/domain/types.ts pattern=export interface AutomationRule
- `Read`: path=<repo>/README.md limit=70

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/automationPolicy.test.ts limit=100
- `Grep`: path=<repo>/src/domain pattern=budget|dedupe|seen

</details>

## 9. Ассистент

В этом симуляторе правила автоматики напрямую управляют **автозаказами** в конце каждого дня (после продаж и аренды). Деньги за заказ списываются сразу, товар приходит **на следующий день**. Ошибки в настройках не «ломают» игру технически — они бьют по **кассе, остаткам и выручке**.

## Нехватка товара (слишком низкий порог, малый заказ, выключенные правила)

- Если `minStock` / целевой остаток (`fillTo`, `daysCover`, `statsAvg` и т.п.) занижены или `orderQty` мал, остаток часто падает ниже дневного спроса.
- Продажа ограничена остатком: продаётся `min(спрос, остаток)`; недопроданный спрос **не превращается в выручку** (в README это явно: при нуле на полке SKU «гаснет» на следующий день).
- В итоге: **просадка выручки**, рост **out-of-stock**, при долгой симуляции — слабее накопление статистики продаж и сигналов адаптации спроса.

## Перерасход кассы (слишком агрессивные заказы)

- Высокий порог, большой `orderQty`, широкий **scope** (`stallCatalog` — до 5 SKU, `fullCatalog` — весь каталог), завышенные `targetStock` / `coverDays` / `demandFactor` дают крупные или частые заказы по многим позициям.
- С каждого автозаказа **сразу уходит** `companyCashCents` (себестоимость × количество, с учётом пошлин из адаптации).
- Последствия: **заморозка оборотных средств** в ожидающих поставках, сложнее платить **аренду** (800 ₽/день ларёк, 8 000 ₽/день магазин/сеть), открывать **магазин/сеть** или докупать кассы; возможен кассовый разрыв при одновременных крупных заказах.

## Недостаток денег на заказ

- Если кассы не хватает, `placeOrder` падает с `INSUFFICIENT_CASH`, и автоматика **молча пропускает** этот заказ — **без операции в журнале** (тест это фиксирует).

```265:293:src/domain/automation.test.ts
  it('skips silently when store cannot afford the order (no ops)', () => {
    // ...
    expect(next.operations).toHaveLength(0)
    expect(next.pendingOrders).toHaveLength(0)
```

- Выглядит как «автоматика есть, но не работает»: остатки не пополняются → снова **потеря продаж**, пока не поднимете кассу или не ослабите правила.

## Слишком жёсткий дневной бюджет (`dailyBudgetCents`, апгрейд `budget-daily`)

- Бюджет на точку общий на проход всех правил: при нехватке сумма **урезается** (`floor(остаток / цена закупки)`), на нуле позиция **пропускается**.
- Итог: частичное пополнение, «дырявая» матрица остатков, те же **дефициты** по отдельным SKU при формально включённой автоматике.

## Несколько правил на один товар

- На пару **магазин + товар** срабатывает **только первое** подошедшее правило в списке (дедупликация).
- Второе правило для того же SKU **не компенсирует** ошибку первого: можно думать, что «запасное» правило страхует, а на деле оно не выполняется.

## Несоответствие режима и ожиданий

| Ошибка настройки | Эффект в симуляторе |
|------------------|---------------------|
| Режимы `fillTo`, `demandFactor`, `daysCover`, ABC без купленного апгрейда | Откат к простому **fixed** (порог + фиксированный заказ) — правило ведёт себе не так, как задумано |
| `considerPending` без учёта логики «уже в пути» | Заказ откладывается, пока в остаток не включат ожидаемые поставки → риск **обнуления** до прихода завтрашней партии |
| Все правила **выключены** или нет **1С / onec-core** | Автозаказов нет; при симуляции месяца без ручных заказов сеть **сама не закупается** |
| Широкий scope + низкий порог на все позиции | В один вечер — **пачка заказов** и резкий отток кассы |

## Задержка на день

Даже идеальное правило срабатывает **после** продаж текущего дня; поставка — **завтра**. Слишком поздний порог + один день логистики усиливают **короткие out-of-stock** между днями.

---

**Кратко:** некорректная автоматика ведёт либо к **упущенной выручке** (мало/нет заказов, бюджет, нет денег, тихий пропуск), либо к **истощению кассы и избытку запасов** (агрессивные пороги и охват), плюс постоянная **аренда** давит на баланс. Контроль: **превью автозаказа**, журнал операций (`automation` + `order`), ожидающие поставки и отчёты по кассе/выручке — там видно, заказывает ли система то, что вы ожидаете, и хватает ли денег.

If you want, we can walk through a concrete rule set on your current stage (ларёк / магазин / сеть) and spell out likely failure modes day by day.

## 10. Пользователь

А что мы можем придумать чтобы игрок не пытася слишком агрессивно всё заказывать?

## 11. Ассистент

Проверяю, какие ограничения и сигналы уже есть в симуляторе — от этого оттолкнёмся в идеях против «агрессивного» заказа.

<details><summary>Инструменты</summary>

- `Grep`: path=<repo> pattern=budget|склад|overstock|лимит|штраф|holding|замороз
- `Grep`: path=<repo>/src pattern=previewAutomation|алерт|alert
- `Read`: path=<repo>/docs/plans/02-дополнительные-фичи.md limit=80

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/screens/AutomationScreen.tsx offset=240 limit=120
- `Read`: path=<repo>/src/ui/screens/OverviewScreen.tsx limit=50
- `Read`: path=<repo>/docs/plans/02-дополнительные-фичи.md offset=75 limit=60

</details>

## 13. Ассистент

Идея не в том, чтобы «запретить заказывать», а чтобы **переизбыток стал дорогим или невыгодным**, а игрок заранее видел последствия. У вас уже есть задел: **dry-run превью** правила, **`dailyBudgetCents`** (апгрейд «Лимит автозаказа в день»), тихий отказ при **нехватке кассы** — этого мало как осознанный тормоз.

---

### 1. Экономика «хранения» (самый естественный анти-спам)

| Механика | Как учит игрока |
|----------|------------------|
| **Платёж за хранение** | N ₽/день за каждые X единиц остатка на складе (или за превышение «нормального» запаса). Агрессивный заказ = меньше свободной кассы + растущая аренда «склада». |
| **Ёмкость склада** (у вас в плане F1/F7) | Заказ сверх вместимости **отклоняется** с понятной ошибкой в журнале, не молча. Игрок вынужден планировать, а не забивать полку. |
| **Срок годности / списание** (для части SKU) | Перезаказ свежих товаров без оборота → операция `write-off`, минус в отчётах. Хорошо стыкуется с режимами `daysCover` / `statsAvg`. |

Для симулятора учёта это сильнее, чем arbitrary cap: игрок учится **балансу оборот / запас**, а не «угадыванию лимита разработчика».

---

### 2. Жёстче связать заказ с деньгами и runway

- **Превью на месяц, не на сегодня**: рядом с «Проверить правило» — «если так 30 дней: −X ₽ закупки, средний остаток Y, дней до нуля кассы Z» (простой прогон `previewAutomation` + `simulateDays` без коммита).
- **Порог предупреждения**: если сегодняшний план автозаказа съест >N% кассы или оставит меньше, чем `аренда × K` дней — **жёлтый/красный** баннер на главной и в автоматике (сейчас алерты только про **низкий** остаток — зеркальный «избыток запаса / опасный отток кассы» логичен).
- **Лимит заказа в правиле** (дешёвый домен): поля `maxOrderQty` / `maxOrderCostCents` — игрок сам ставит потолок; без апгрейда по умолчанию разумный cap на этапе ларька.

Уже есть `INSUFFICIENT_CASH` без записи в журнал — стоит **логировать отказ** (`automation_skipped`: причина, правило, сумма). Иначе агрессия кажется «магией», а не экономикой.

---

### 3. Прогрессия автоматики как «зрелость», не чит

Сейчас дерево даёт **больше мощности** (каталог, ABC, fill-to). Можно добавить симметрию:

- **«Финконтроль»** (после `budget-daily`): глобальный **дневной лимит закупок на компанию**, `maxStock` / **ceiling** в `fillTo` и `daysCover`, опция «не заказывать, если остаток > целевого».
- **Обязательное превью** перед включением правила с scope `fullCatalog` / агрессивным режимом: галочка «я видел сумму заказа сегодня: … ₽».

Покупка апгрейдов тогда = не только «заказывай всё», но и **«заказывай умно»**.

---

### 4. UX-подсказки без новой механики

- В форме правила **рекомендуемый диапазон** из домена: «спрос ~5 шт/день → порог 3–7, заказ 5–10» (`getDailyDemand` / средние продажи).
- Подсветка **избыточного остатка**: `остаток > coverDays × спрос × 1.5` → серая подсказка «вероятный перезапас».
- В отчётах метрика **оборачиваемость** или «дни запаса по SKU» — агрессивный игрок видит 40 дней молока на полке.

Это снижает импульс «поставлю minStock = 100 на всякий случай».

---

### 5. Чего лучше избегать

- **Жёсткий daily cap без объяснения** («можно заказать только 50 шт») — ощущается арбитражом, не симулятором.
- **Штрафы только за большие заказы** без учёта оборота — наказывают за успех.
- **Случайные события** «заблокировали заказ» — ломают учебный характер симулятора.

---

### Практичный минимальный набор (если делать по приоритету)

1. **Журнал отказов автозаказа** (касса, потолок, склад) — мало кода, сильный feedback.  
2. **Алерт «опасный отток кассы»** + расширить превью суммой в ₽ на все включённые правила.  
3. **Хранение или ёмкость склада** на ларьке/магазине — один чёткий рычаг против «закажу всё в каталоге».  
4. **`maxOrderCostCents` в правиле** и разумные дефолты для `fixed` на старте.

Если скажешь, хочешь ли ты **мягкий коучинг** (подсказки + отчёты) или **жёсткую экономику** (склад + хранение + списание), можно набросать конкретную спецификацию полей в `AutomationRule` и экранов под ваш текущий домен.

## 14. Пользователь

Давай сделаем и ёмкость склада, и платёж за хранение (только ценник один за сам склад, при превышении ёмкости, он в несколько раз больше ). Так же давай добавим что часть продуктов портиться со временем, то есть к продуктам добавляем дату их срока годности, по истечении этого срока продукты списываются (выкидываются). Так же давай добавим раздел help, или подсказки, или справки. Его нужно разместить в модалке на весь экран, вызываемой по кнопке в правом верхнем углу, иконка кнопки - знак вопроса.

## 15. Ассистент

Реализуем склад (ёмкость и плата за хранение), срок годности со списанием и полноэкранную справку. Изучаю текущую модель товаров, склада и оболочку UI.

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/types.ts
- `Read`: path=<repo>/src/domain/rent.ts
- `Read`: path=<repo>/src/domain/orders.ts
- `Grep`: path=<repo>/src/domain pattern=stock glob=**/*

</details>

## 16. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/economy.ts
- `Read`: path=<repo>/src/domain/operations.ts
- `Read`: path=<repo>/src/domain/initialState.ts
- `Read`: path=<repo>/src/ui/SimulatorShell.tsx limit=120

</details>

## 17. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/AppChrome.tsx
- `Glob`: glob_pattern=**/storage/** target_directory=<repo>
- `Read`: path=<repo>/src/domain/index.ts

</details>

## 18. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/storage/persistence.ts
- `Read`: path=<repo>/src/domain/totals.ts limit=80
- `Read`: path=<repo>/src/test/fixtures.ts limit=80

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/storage/validate.ts
- `Read`: path=<repo>/src/storage/constants.ts
- `Grep`: path=<repo> pattern=\.stock glob=**/*.{ts,tsx}

</details>

## 20. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/totals.ts offset=80
- `Grep`: path=<repo> pattern=type === 'rent'
- `Read`: path=<repo>/src/ui/SimulatorShell.test.tsx limit=40

</details>

## 21. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=<repo> pattern=stock:
- `Read`: path=<repo>/src/ui/screens/OperationsScreen.tsx offset=170 limit=80

</details>

## 22. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=<repo> pattern=OPERATION_LABELS
- `Read`: path=<repo>/src/ui/components/ActiveStorePanel.tsx

</details>

## 23. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=<repo>/src pattern=simulateDays|chargeDailyRent

</details>

## 24. Ассистент

Пишем доменную логику и тесты, затем обновим UI.

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/domain/inventory.test.ts
- `Write`: path=<repo>/src/domain/warehouse.test.ts
- `StrReplace`: path=<repo>/src/domain/economy.ts

</details>

## 25. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/types.ts
- `StrReplace`: path=<repo>/src/domain/types.ts
- `StrReplace`: path=<repo>/src/domain/types.ts
- `StrReplace`: path=<repo>/src/domain/types.ts
- `Write`: path=<repo>/src/domain/inventory.ts
- `Write`: path=<repo>/src/domain/warehouse.ts

</details>

## 26. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/orders.ts
- `StrReplace`: path=<repo>/src/domain/orders.ts
- `StrReplace`: path=<repo>/src/domain/orders.ts
- `StrReplace`: path=<repo>/src/domain/operations.ts
- `StrReplace`: path=<repo>/src/domain/operations.ts
- `StrReplace`: path=<repo>/src/domain/operations.ts
- `StrReplace`: path=<repo>/src/domain/operations.ts
- `StrReplace`: path=<repo>/src/domain/automation.ts
- `StrReplace`: path=<repo>/src/domain/automation.ts
- `StrReplace`: path=<repo>/src/domain/automationPolicy.ts
- `StrReplace`: path=<repo>/src/domain/automationPolicy.ts
- `StrReplace`: path=<repo>/src/domain/simulate.ts
- `StrReplace`: path=<repo>/src/domain/simulate.ts
- `StrReplace`: path=<repo>/src/domain/simulate.ts
- `StrReplace`: path=<repo>/src/domain/simulate.ts
- `StrReplace`: path=<repo>/src/domain/totals.ts
- `StrReplace`: path=<repo>/src/domain/totals.ts
- `StrReplace`: path=<repo>/src/domain/totals.ts
- `StrReplace`: path=<repo>/src/domain/totals.ts
- `StrReplace`: path=<repo>/src/domain/index.ts

</details>

## 27. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/orders.ts
- `StrReplace`: path=<repo>/src/domain/initialState.ts
- `StrReplace`: path=<repo>/src/domain/initialState.ts
- `StrReplace`: path=<repo>/src/domain/stages.ts
- `StrReplace`: path=<repo>/src/test/fixtures.ts
- `StrReplace`: path=<repo>/src/storage/validate.ts
- `StrReplace`: path=<repo>/src/storage/validate.ts

</details>

## 28. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=<repo> pattern=stock:
- `Grep`: path=<repo> pattern=\.stock

</details>

## 29. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && rg -l 'stock:' --glob '*.ts' --glob '*.tsx' | grep -v 'src/domain/automation.ts' | xarg… description=Bulk rename stock to stockLots in tests/UI

</details>

## 30. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/operations.test.ts
- `Read`: path=<repo>/src/domain/orders.test.ts offset=310 limit=70
- `Read`: path=<repo>/src/ui/screens/OverviewScreen.tsx

</details>

## 31. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/simulate.test.ts
- `Read`: path=<repo>/src/ui/constants.ts
- `Grep`: path=<repo>/src/ui pattern=storageCents|rentCents

</details>

## 32. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/simulate.test.ts
- `StrReplace`: path=<repo>/src/domain/simulate.test.ts
- `StrReplace`: path=<repo>/src/ui/constants.ts
- `StrReplace`: path=<repo>/src/ui/components/ActiveStorePanel.tsx
- `StrReplace`: path=<repo>/src/ui/components/ActiveStorePanel.tsx
- `StrReplace`: path=<repo>/src/ui/components/ActiveStorePanel.tsx
- `StrReplace`: path=<repo>/src/ui/components/ActiveStorePanel.tsx
- `StrReplace`: path=<repo>/src/ui/components/ActiveStorePanel.tsx
- `StrReplace`: path=<repo>/src/ui/screens/OverviewScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/OverviewScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/OperationsScreen.tsx

</details>

## 33. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/ActiveStorePanel.tsx
- `Read`: path=<repo>/src/ui/components/StageSchemeDiagram.tsx offset=85 limit=60

</details>

## 34. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/components/ActiveStorePanel.tsx
- `Read`: path=<repo>/src/ui/components/StageSchemeDiagram.tsx limit=20
- `Read`: path=<repo>/src/ui/screens/TotalsScreen.tsx limit=55
- `Read`: path=<repo>/src/ui/screens/OperationsScreen.tsx limit=20

</details>

## 35. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/components/StageSchemeDiagram.tsx
- `StrReplace`: path=<repo>/src/ui/components/StageSchemeDiagram.tsx
- `StrReplace`: path=<repo>/src/ui/components/StageSchemeDiagram.tsx
- `StrReplace`: path=<repo>/src/ui/screens/OperationsScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/OperationsScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/OperationsScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/OperationsScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/TotalsScreen.tsx
- `Write`: path=<repo>/src/ui/screens/HelpScreen.tsx
- `StrReplace`: path=<repo>/src/ui/components/AppChrome.tsx
- `StrReplace`: path=<repo>/src/ui/components/AppChrome.tsx
- `StrReplace`: path=<repo>/src/ui/components/AppChrome.tsx
- `StrReplace`: path=<repo>/src/ui/components/AppChrome.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorShell.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorShell.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorShell.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorShell.tsx

</details>

## 36. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=<repo> pattern=AppChrome
- `Grep`: path=<repo>/src pattern=store\.stock[^L]
- `StrReplace`: path=<repo>/src/domain/inventory.test.ts

</details>

## 37. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/AppChrome.test.tsx
- `Grep`: path=<repo>/src/domain/totals.test.ts pattern=rentCents|PeriodTotals

</details>

## 38. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/totals.test.ts limit=100
- `StrReplace`: path=<repo>/src/ui/components/AppChrome.test.tsx
- `StrReplace`: path=<repo>/src/ui/components/AppChrome.test.tsx
- `StrReplace`: path=<repo>/src/ui/components/AppChrome.test.tsx

</details>

## 39. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/totals.test.ts
- `StrReplace`: path=<repo>/src/domain/simulate.test.ts
- `Write`: path=<repo>/src/ui/screens/HelpScreen.test.tsx
- `StrReplace`: path=<repo>/README.md
- `Shell`: command=cd <repo> && npm run check description=Run typecheck, lint, format, tests

</details>

## 40. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/totals.ts
- `Shell`: command=cd <repo> && npm run check description=Re-run full check after totals fix

</details>

## 41. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && npx prettier --write src/domain/inventory.test.ts src/domain/inventory.ts src/domain/wa… description=Format files and run tests

</details>

## 42. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/simulate.test.ts
- `StrReplace`: path=<repo>/src/ui/screens/HelpScreen.test.tsx
- `Shell`: command=cd <repo> && npm run check description=Full check after test fixes

</details>

## 43. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && git add -A && git status && git commit -m "$(cat <<'EOF' feat: склад, срок годности и с… description=Stage changes and create local commit

</details>

## 44. Ассистент

Кратко, что сделано:

### Склад и хранение
- Ёмкость по этапу: ларёк **80** шт., магазин/сеть **300** шт. (`WAREHOUSE_CAPACITY_UNITS`).
- Каждый день с каждой точки списывается **фиксированная** плата: ларёк **150 ₽**, магазин/сеть **450 ₽**; при переполнении — **×3** (ларёк **450 ₽**).
- Операция `storage` в журнале; в отчётах — строка «Хранение склада».
- На главной: **остаток / ёмкость** и текущая плата (с пометкой о ×3).

### Срок годности
- У товара поле `shelfLifeDays` (вода без срока).
- Остатки — **партии** `stockLots` (FIFO при продаже).
- При поставке задаётся `expiresOnDay`; в начале дня просрочка → операция **`writeoff`**.
- Стартовый каталог: молоко 7 дн., хлеб 3, яйца 14, сыр 21.

### Цикл дня
`поставки → списание просрочки → продажи → аренда → хранение → автозаказы`

### Справка
- Кнопка **?** справа в шапке (рядом с настройками) → **полноэкранная модалка** с разделами про цикл, склад, срок годности, автоматику.

### Совместимость
- Импорт JSON: старый `stock[]` автоматически превращается в `stockLots`.

`npm run check` — зелёный. Локальный коммит: `feat: склад, срок годности и справка`.

