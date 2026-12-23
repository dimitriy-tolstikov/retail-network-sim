# Cursor: [изображение] [изображение] Почему вот так, как на жёлтой области линия идёт ступенькой? Нужно доработать алгоритм так, чтобы он строил минимум изгибов на пустом месте. Там скорее всего какая-то ошибка.

- Дата: 2026-12-19 02:26 (локальное время)
- Сессия: `27577121-7910-4695-ab47-906e753a6cb9`
- Источник: `~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/27577121-7910-4695-ab47-906e753a6cb9/27577121-7910-4695-ab47-906e753a6cb9.jsonl`

> Текст пользователя и ответы ассистента приведены полностью; вызовы инструментов
> сокращены до имени и ключевых аргументов. Результаты инструментов не включены.

## 1. Пользователь

[Image]
<image_files>
The following images were provided by the user and saved to disk for future use:
1. ~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/assets/image-02591d1b-7f2b-40b4-adbb-e009be4d6818.png

These files can be read with tools, copied to other locations, or attached to subagents using the file_attachments parameter.
</image_files>

Почему вот так, как на жёлтой области линия идёт ступенькой? Нужно доработать алгоритм так, чтобы он строил минимум изгибов на пустом месте. Там скорее всего какая-то ошибка.

## 2. Ассистент

Ищем в коде алгоритм построения ортогональных соединителей между узлами.

<details><summary>Инструменты</summary>

- `Grep`: pattern=orthogonal|path|routing|connector|edge glob=**/*.{ts,tsx}
- `Grep`: pattern=изгиб|bend|segment glob=**/*.{ts,tsx}

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts offset=1000 limit=350
- `Read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.test.ts offset=310 limit=80

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts offset=700 limit=320
- `Grep`: pattern=buildRoutePointsForChannel|zBendPenalty|simplifyPoints|ensureVerticalEntry glob=**/automationUpgradeGraphLayout.ts

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts offset=440 limit=280

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: pattern=onec-core|act-fill-to|mem-rules glob=**/*
- `Shell`: command=cd <repo> && npm run test -- --run src/ui/components/automationUpgradeGraphLayout.test.ts 2>&1 | tai… description=Run graph layout tests

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && npx tsx -e " import { layoutPurchasableUnlockGraph, buildUpgradeEdgePaths } from './src… description=Debug edge paths for onec-core children

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.test.ts limit=25

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && npx vitest run -e " import { buildUpgradeEdgePaths, layoutPurchasableUnlockGraph } from… description=Try vitest inline - may fail

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: pattern=function countBends|bendCount glob=**/*
- `Read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts limit=50

</details>

## 11. Ассистент

Скорее всего, при разведении параллельных линий сдвигается только участок перекрытия, а не весь ствол — проверяю.

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts offset=1245 limit=55

</details>

## 12. Ассистент

При разведении параллельных линий сдвигается только участок перекрытия, из‑за чего появляется «лесенка». Добавляем тест и исправление.

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.test.ts offset=360 limit=15
- `Grep`: pattern=verticalSegmentCrossesNode|horizontalSegmentCrossesNode glob=**/automationUpgradeGraphLayout.ts

</details>

## 13. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.test.ts
- `StrReplace`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts
- `StrReplace`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts
- `StrReplace`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts

</details>

## 14. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && npm run test -- --run src/ui/components/automationUpgradeGraphLayout.test.ts 2>&1 description=Run layout tests after fix

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts
- `Shell`: command=cd <repo> && npm run check 2>&1 description=Full project check

</details>

## 16. Ассистент

## Почему была «лесенка»

Соединители строятся в `buildUpgradeEdgePaths` в `automationUpgradeGraphLayout.ts`. Когда от одного родителя (например, «1C: Автоматизация») идут две линии к соседним детям, `separateParallelOverlaps` разводит параллельные стволы на `UPGRADE_WIRE_PITCH` (8 px).

**Ошибка:** при сдвиге вертикального ствола в `yMin` / `yMax` брались только координаты **участка перекрытия** с другой линией, а не весь ствол. Сдвигался только этот кусок — остальная часть колонки оставалась на старом X. Получалось: вниз → короткий шаг в сторону → снова вниз → ещё шаг (жёлтая область на скрине), хотя между карточками пусто.

## Что сделано

1. **Полный сдвиг ствола** — при разводке используется весь диапазон Y из `trunkSpan` / `verticalColumnExtents`, а не только overlap.
2. **`removeStaircaseJogs`** — после разводки короткие горизонтали «в один pitch» (последствия частичного сдвига) заменяются на один изгиб «вниз — в сторону — вниз», если путь не пересекает карточки.
3. **Регрессионный тест** на паттерн «вертикаль — короткий горизонталь — вертикаль» у соседних веток от одного родителя.

`npm run check` проходит. Обнови страницу дерева улучшений — линия к «Довести до уровня» должна идти одним Z/L, без ступенек. Если нужен коммит — напиши.

