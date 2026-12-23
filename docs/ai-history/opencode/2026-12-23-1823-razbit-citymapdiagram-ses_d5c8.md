# OpenCode: Разбить CityMapDiagram

- Дата: 2026-12-23 18:23 (локальное время)
- Сессия: `ses_d5c8025c0ffe3omel07uSXkxqb`
- Родительская сессия: `ses_d5cb863c4ffegmSWwrVIK08cae`
- Источник: `~/.local/share/opencode/opencode.db`

> Текст пользователя и ответы ассистента приведены; вызовы инструментов
> сокращены. Reasoning модели и результаты инструментов не включены.

## 1. Пользователь

You are a subagent spawned by another session.
Ты работаешь в репозитории <repo> (TypeScript strict, React 19, Vite, Vitest). Прочитай AGENTS.md и docs/plans/03-backlog-после-аудита.md (P3 «Разрезать крупные файлы», CityMapDiagram).

Это ПАРАЛЛЕЛЬНАЯ ВОЛНА: другие агенты одновременно правят другие файлы.

ЖЁСТКИЕ ОГРАНИЧЕНИЯ
- Твоя зона: src/ui/components/CityMapDiagram.tsx, src/ui/components/CityMapDiagram.test.tsx и НОВЫЕ файлы в src/ui/components/cityMapDiagram/.
- НЕ трогай cityMap/CityMapWorld.tsx, cityMap/IsoPrimitives.tsx, index.css, domain, другие экраны.
- НЕ запускай git, `npm run check`, `npm run build`, `npm install`.
- Точечный тест: `npx vitest run src/ui/components/CityMapDiagram.test.tsx`.
- Если нужен файл вне зоны — опиши в отчёте.

ЗАДАЧА
Разбей 814-строчный CityMapDiagram.tsx на небольшие модули по ответственности (обработка жестов/зума/пана, клавиатура и a11y, рендер SVG-контейнера, работа с viewBox, hover-состояние и т.п.). Публичный API сохрани: CityMapDiagram.tsx остаётся barrel-файлом с теми же экспортами (компонент и типы/handle). Поведение не меняй, все 14 существующих тестов должны пройти без изменения ожиданий. Не добавляй фич.

ПРОВЕРКА
npx prettier --write по своим файлам; npx vitest run src/ui/components/CityMapDiagram.test.tsx. Полный check сделает оркестратор.

ОТЧЁТ: структура модулей, строки до/после, тест и результат, предложенное сообщение коммита.

## 2. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]
- `read`: path=<repo>/src/ui/components/CityMapDiagram.test.tsx [completed]
- `read`: path=<repo>/docs/plans/03-backlog-после-аудита.md [completed]

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/components [completed]
- `read`: path=<repo>/src/ui/components/cityMap [completed]

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src/domain pattern=export (interface|type) CityMap\b [completed]
- `grep`: path=<repo>/src/domain/index.ts pattern=CityMap [completed]
- `read`: path=<repo>/src/ui/components/cityMap/cityMapView.ts [completed]

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src/domain pattern=interface CityMap|type CityMap|CityMap = [completed]
- `grep`: path=<repo>/src/domain pattern=export function getCityMap [completed]

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src/domain/index.ts pattern=CityMapState|export \* [completed]
- `read`: path=<repo>/src/domain/index.ts limit=80 [completed]

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/components/cityMap/CityMapHoverCard.tsx [completed]
- `read`: path=<repo>/src/ui/components/cityMap/types.ts [completed]

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/test/setup.ts [completed]
- `read`: path=<repo>/src/ui/components/cityMap/CityMapWorld.tsx limit=120 [completed]

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `glob`: pattern=.oxlintrc* [completed]
- `glob`: pattern=oxlint* [completed]
- `read`: path=<repo>/src/ui/components/cityMapIsoLayout.ts limit=60 [completed]

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/package.json [completed]
- `glob`: pattern=**/*oxlint* [completed]

</details>

## 11. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/.oxlintrc.json [completed]

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/components/cityMap/buildCityMapScene.ts limit=80 [completed]
- `grep`: path=<repo>/src/ui/components/cityMapIsoLayout.ts pattern=export (function|const|type|interface) [completed]

</details>

## 13. Ассистент

Now I'll create the new module structure. Starting with the leaf modules (types, styles, hooks).

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/components/cityMapDiagram/types.ts [completed]
- `write`: path=<repo>/src/ui/components/cityMapDiagram/styles.ts [completed]
- `write`: path=<repo>/src/ui/components/cityMapDiagram/usePrefersFinePointer.ts [completed]
- `write`: path=<repo>/src/ui/components/cityMapDiagram/useHostSize.ts [completed]

</details>

## 14. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/components/cityMapDiagram/occupants.ts [completed]
- `write`: path=<repo>/src/ui/components/cityMapDiagram/useViewBoxControls.ts [completed]

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/components/cityMapDiagram/useMapGestures.ts [completed]

</details>

## 16. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/components/cityMapDiagram/useHoverCard.ts [completed]

</details>

## 17. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/components/cityMapDiagram/useHoverCard.ts [completed]
- `edit`: path=<repo>/src/ui/components/cityMapDiagram/useHoverCard.ts [completed]

</details>

## 18. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/components/cityMapDiagram/useCellAction.ts [completed]
- `write`: path=<repo>/src/ui/components/cityMapDiagram/useCityMapOverlays.ts [completed]

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/components/cityMapDiagram/useCityMapOverlays.ts [completed]

</details>

## 20. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/components/cityMapDiagram/CityMapToolbar.tsx [completed]
- `write`: path=<repo>/src/ui/components/cityMapDiagram/CityMapCanvas.tsx [completed]
- `write`: path=<repo>/src/ui/components/cityMapDiagram/CityMapLegend.tsx [completed]
- `write`: path=<repo>/src/ui/components/cityMapDiagram/CityMapDisplayOptions.tsx [completed]
- `write`: path=<repo>/src/ui/components/cityMapDiagram/CityMapHint.tsx [completed]

</details>

## 21. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src/domain pattern=export function listCityDistrictLabels|interface CityDistrictLabel [completed]
- `grep`: path=<repo>/src/ui/components/cityMapIsoLayout.ts pattern=export function computeIsoInitialViewBox|export function zoomViewBoxAtPoint [completed]

</details>

## 22. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/components/cityMapDiagram/CityMapDiagramView.tsx [completed]

</details>

## 23. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/components/cityMapDiagram/CityMapDiagram.tsx [completed]

</details>

## 24. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/components/cityMapDiagram/CityMapDiagram.tsx [completed]
- `write`: path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 25. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/ui/components/CityMapDiagram.tsx src/ui/components/CityMapDiagram.test.tsx "src/ui/components/cityMapDiagram/**/*.… workdir=<repo> [completed]

</details>

## 26. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/ui/components/CityMapDiagram.test.tsx workdir=<repo> [completed]

</details>

## 27. Ассистент

All 14 tests pass. Let me also typecheck to catch any type errors in my new modules (other agents' files may show unrelated errors; I'll focus on mine).

<details><summary>Инструменты</summary>

- `shell`: command=npx tsc -b --pretty false 2>&1 | head -50 workdir=<repo> [completed]

</details>

## 28. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=wc -l src/ui/components/CityMapDiagram.tsx "src/ui/components/cityMapDiagram"/* | sort -n workdir=<repo> [completed]

</details>

## 29. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/components/cityMapDiagram/CityMapDiagram.tsx limit=60 [completed]
- `read`: path=<repo>/src/ui/components/cityMapDiagram/useHoverCard.ts offset=120 limit=50 [completed]

</details>

## 30. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=from ['"].*CityMapDiagram['"] [completed]

</details>

## 31. Ассистент

<details><summary>Инструменты</summary>

- `glob`: pattern=src/ui/{screens,components}/{OverviewScreen,StoresScreen,StorePlacementModal}*.test.tsx [completed]

</details>

## 32. Ассистент

Готово. Все 14 тестов зелёные, поведение сохранено.

## Что сделано

`src/ui/components/CityMapDiagram.tsx` (815 строк) превращён в 6-строчный barrel с прежним публичным API. Реализация разложена по `src/ui/components/cityMapDiagram/` (17 модулей, самый крупный 202 строки):

```
src/ui/components/CityMapDiagram.tsx       6   barrel: CityMapDiagram + 3 типа
src/ui/components/cityMapDiagram/
  types.ts                                21   Props / Handle / InteractionMode
  styles.ts                               53   CSSProperties-константы
  occupants.ts                            60   occupant grid, blockAt
  usePrefersFinePointer.ts                15   media query (pointer: fine)
  useHostSize.ts                          28   ResizeObserver размеров хоста
  useViewBoxControls.ts                   85   viewBox + anchor, focus/reset/zoom
  useMapGestures.ts                      202   drag/pan, wheel, pinch, DragSession
  useHoverCard.ts                        164   hover/tap, hover card model
  useCellAction.ts                        64   клик по клетке (view/pick)
  useCityMapOverlays.ts                   75   player markers, rival markers, подписи
  CityMapToolbar.tsx                      40   слои, зум-кнопки, сброс вида
  CityMapCanvas.tsx                       69   SVG-контейнер: defs, фон, World
  CityMapLegend.tsx                       29   легенда
  CityMapDisplayOptions.tsx               31   чекбоксы подписей/высоты
  CityMapHint.tsx                         35   нижняя подсказка
  CityMapDiagramView.tsx                 144   презентационная оболочка
  CityMapDiagram.tsx                     202   связывание хуков
```

Клавиатурной обработки в исходнике не было, поэтому a11y (роли `img`, `aria-label`) осталась в view-компонентах без отдельного модуля. Тестовый файл не изменялся.

## Проверка

- `npx prettier --write` по своим файлам — выполнено.
- `npx vitest run src/ui/components/CityMapDiagram.test.tsx` → **14 passed (14)**, 1 файл.
- `npx tsc -b` → ошибок в моих файлах нет; единственные ошибки — в `src/domain/orders.ts` (вне моей зоны, правки другого агента).
- Файлы вне зоны не трогал: `cityMap/CityMapWorld.tsx`, `cityMap/IsoPrimitives.tsx`, `index.css`, domain, тестовый файл.

## Предлагаемое сообщение коммита

```
refactor(ui): split CityMapDiagram into cityMapDiagram modules

- keep CityMapDiagram.tsx as a barrel with the same public exports
- extract viewBox controls, pointer/wheel/pinch gestures, hover card,
  cell actions, overlays, occupant grid and the SVG shell
- no behavior change; existing 14 CityMapDiagram tests pass unchanged
```

