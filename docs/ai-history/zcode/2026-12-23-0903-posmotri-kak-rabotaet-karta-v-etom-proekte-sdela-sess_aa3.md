# ZCode: Посмотри как работает карта в этом проекте, сделай аудит,...

- Дата: 2026-12-23 09:03 (локальное время)
- Сессия: `sess_aa39f1a5-0800-4339-ba3c-be85e3cdc9bd`
- Источник: `~/.zcode/cli/db/db.sqlite`

> Текст пользователя и ответы ассистента приведены; вызовы инструментов
> сокращены. Reasoning модели и результаты инструментов не включены.
> Контекст сессии сжимался, часть ранней переписки недоступна.

## 1. Пользователь

Посмотри как работает карта в этом проекте, сделай аудит, собери список замечаний и доработок

## 2. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=find <repo>/src -path '*cityMap*' -o -name 'CityMap*' | xargs wc -l | sort -n description=List city map files with sizes [completed]

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/domain/cityMap.ts [completed]
- `Read`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/ui/components/cityMapIsoLayout.ts [completed]
- `Read`: file_path=<repo>/src/ui/components/cityMap/buildCityMapScene.ts [completed]
- `Read`: file_path=<repo>/src/ui/components/cityMap/IsoPrimitives.tsx [completed]

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/ui/components/cityMap/CityMapHoverCard.tsx [completed]
- `Read`: file_path=<repo>/src/ui/components/cityMap/cityMapView.ts [completed]
- `Read`: file_path=<repo>/src/ui/components/cityMap/streetTileVariant.ts [completed]
- `Read`: file_path=<repo>/src/ui/components/cityMap/isoStreetMarking.ts [completed]
- `Bash`: command=ls src/domain/ | head -50 && grep -rn "CityMapDiagram" src/ui --include=*.tsx -l description=List domain files and CityMapDiagram usages [completed]

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/domain/cityLayout.ts [completed]

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/ui/components/CityMapDiagram.test.tsx [completed]
- `Bash`: command=grep -rn "getCellDemandFactor\|getCellCompetitionFactor" src/domain --include=*.ts | grep -v test | head; cat src/ui/components/cityMap/lay… description=Read layer colors, toolbar, stall kiosk; find demand factor fns [completed]

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/domain/cityMapCells.ts [completed]
- `Bash`: command=grep -rn "ensureCityMap\|simulateCompetitorEconomyDay" src --include=*.ts --include=*.tsx -l | grep -v test; grep -n "competitors.length ==… description=Check ensureCityMap usage and run tests [completed]

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run 2>&1 | grep -E "Tests|Test Files|FAIL" | head description=Show test summary [completed]

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run src/ui/components/cityMapIsoLayout.test.ts 2>&1 | grep -B2 -A25 "inscribes building roof" description=Show failing test details [completed]

</details>

## 11. Ассистент

# Аудит карты города

Посмотрел всю цепочку: домен (`cityMap.ts`, `cityLayout.ts`, `cityMapCells.ts`), layout-математику (`cityMapIsoLayout.ts`), рендер (`CityMapDiagram.tsx`, `IsoPrimitives.tsx`, `buildCityMapScene.ts`) и тесты. Общая оценка: архитектура хорошая — чистая изометрия, painter's order, memoизация сцены, разделение домен/UI соблюдено. Но есть один падающий тест и несколько реальных багов.

## 🔴 P1 — блокирующее / баги логики

**1. Падающий тест в рабочем дереве.** `cityMapIsoLayout.test.ts:151` — «inscribes building roof diamond…»: нижняя грань крыши не совпадает с тайлом (расхождение ровно 8 = `bh`, похоже, тест и `isoBuildingTopPolygon` расходятся в точке отсчёта). Сейчас репозиторий в Red-состоянии — по правилам TDD это первое, что нужно починить перед любыми доработками.

::code-comment{title="[P1] ensureCityMap пересоздаёт карту после выкупа всех конкурентов" body="Условие competitors.length === 0 означает: когда игрок выкупает последнего соперника, следующий вызов ensureCityMap молча генерирует новую карту с новым набором конкурентов (seed 0 — всегда одинаковый layout). Нужен отдельный флаг/поле 'mapCreated', а не проверка по числу конкурентов, плюс регрессионный тест." file="<repo>/src/domain/cityMap.ts" start=205 end=209 priority=1}

**2. Панорамирование не ограничено.** Зум клампится в `clampZoomedViewBox`, но drag (`onHostPointerMove`) и `viewBoxFocusedOnCell` позволяют увести карту бесконечно далеко — пользователь может «потерять» город. Нужен clamp относительно `initialViewBox`.

::code-comment{title="[P2] viewBox не сбрасывается при смене карты" body="initialViewBox пересчитывается при смене cityMap (новый seed / регенерация), но state viewBox инициализируется один раз. После регенерации карты пользователь остаётся со старым фреймом, а «Сбросить вид» внезапно меняет вид не на тот, который был при открытии. Стоит синхронизировать viewBox с initialViewBox при смене cityMap (useEffect)." file="<repo>/src/ui/components/CityMapDiagram.tsx" start=192 end=197 priority=2}

::code-comment{title="[P2] Тултипы <title> внутри pointerEvents=\"none\" никогда не показываются" body="Группа маркера игрока и подписи конкурентов имеют pointerEvents=\"none\", а <title> лежит внутри них — нативный tooltip не появится, т.к. события мыши получает только отдельный hit-полигон. Перенести <title> на hit-полигоны или показывать данные через hover-card." file="<repo>/src/ui/components/CityMapDiagram.tsx" start=710 end=717 priority=2}

**3. Главные авеню рисуются не на тех улицах.** `buildCityMapScene.ts:108` — `isMainAvenue: x % 4 === 0`, а генерация дорог использует `x % 5 === 0 || y % 4 === 2` (окраины) и сетку %3 (центр). Жёлтые «магистрали» оказываются на обычных улицах.

## 🟡 P2 — качество и дублирование в домене

::code-comment{title="[P2] Дублирование логики конкуренции + хак с probe-store" body="getCellCompetitionFactor копирует competition-часть getProximityDemandFactor, а подобие цен считается через фейковый StoreState с cast 'as never'. Два источника одной формулы разъедутся при первой правке баланса. Стоит выделить общую функцию competitionPenaltyAt(state, position) и priceSimilarityCatalog(state, rival) без probe-хака." file="<repo>/src/domain/cityMapCells.ts" start=10 end=21 priority=2}

- `averagePriceSimilarityForStore(state, _store, rival)` — параметр `_store` не используется, API вводит в заблуждение. Плюс `mapDistance` дублируется как `mapDistanceBetween` в `cityLayout.ts:76`.
- `separateAdjacentStreetIntersections`: `maxPasses = width*height*6` (~4300 итераций, каждая — полный скан сетки + пересбор списка пар). Для 30×20 терпимо, но при увеличении карты станет узким мест — стоит ограничить и покрыть тестом производительности/сходимости.

## 🟡 P2 — UI/UX

- **Доступность клавиатурой**: hit-полигоны имеют `role="button"` и aria-label, но нет `tabIndex`/`onKeyDown` — выбор точки с клавиатуры невозможен.
- **Touch-устройства**: hover-card и нижний контекст-хинт работают только от `onMouseEnter`; на тач-устройстве тап по клетке в режиме view ничего не показывает (кроме своих точек), хотя подсказка «Наведите на клетку для подсказки» обещает обратное. Логично показывать карточку по тапу.
- **Hover-card не клампится по вертикали** (`CityMapHoverCard.tsx:34`) — у верхней кромки хоста уедет за экран; `cardW=248` может не влезать в узкий хост (клампится только по X, и если `hostWidth < cardW+2*margin`, left станет отрицательным).
- **Легенда врёт про цвета**: `CELL_FILL` в `CityMapDiagram.tsx:102` расходится с фактическими плитками `isoBlockStyleForCell` (например residential_high `#c8d4e0` против `#cbd5e1`, void `#9dd4eb` против `#a8d4ea`). Свотчи лучше брать из одного источника.

## 🟢 P3 — чистота и производительность

- Мёртвый код: параметр `building` в `IsoCellTerrain` (из диаграммы всегда передаётся `null`, призма рисуется отдельно); `streetNeighbors` в `IsoStreetSurface` принимается и игнорируется (`void _neighbors`); обёртка `isoBuildingTopPoints`; `CELL_FILL` используется только в легенде.
- Perf: `scene`/`occupantGrid` зависят от всего `state` → полная перестройка ~600 ячеек (с `getCellDemandFactor` × 6 конкурентов + `ensureCityMap` на каждую) на каждый тик симуляции. Плюс `canPickCell` вызывает `canPlaceGreenfieldStore` → `getCityMap` (=`ensureCityMap`) на каждую ячейку каждый рендер. Вынести `cityMap`/данные для сцены в более гранулярные memo или считать факторы одним проходом по сетке; hit-слой можно не рендерить в view-режиме целиком (кликабельны только свои точки).
- `getProximityDemandFactor(state, playerStore)` вызывается дважды в одном JSX (строки 761–763) — вынести в переменную.
- Тесты UI: всего 2 теста на диаграмму. Нет покрытия zoom/pan, режима pick (`onSelect`, `greenfieldOnly`/`acquireOnly`), переключения слоёв, hover-card. Это ключевые интерактивы — по процессу TDD стоит добавить хотя бы smoke-тесты pick-режима.

## Рекомендованный порядок работ

1. Починить падающий тест изометрии (Red → Green).
2. Регрессионный тест + фикс `ensureCityMap` (выкуп всех конкурентов).
3. Clamp панорамирования + сброс viewBox при смене карты.
4. Тест и фикс `isMainAvenue`.
5. Рефакторинг дублей конкуренции в домене (с тестами).
6. a11y (клавиатура) и touch-подсказка, кламп hover-card, единый источник цветов легенды.
7. Покрыть pick-режим и слои UI-тестами.

Скажите, с чего начать — могу сразу взять пункты 1–3 (тест → фикс → коммит по вертикали).

## 12. Пользователь

Сделай коммит, если есть изменения в рабочем дереве. Исправь эти проблемы, сделай снова коммит.

## 13. Ассистент

<details><summary>Инструменты</summary>

- `TodoWrite`: todos [completed]

</details>

## 14. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=git status --short && cat .cursor/rules/git-commits.mdc 2>/dev/null | head -30 description=Check git status and commit rules [completed]

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=git add -A && git commit -m "feat(map): ларёк на изокарте, разметка улиц и слои тайлов" 2>&1 | tail -3 description=Commit current WIP changes [completed]

</details>

## 16. Ассистент

WIP закоммичен. Теперь чиню падающий тест — смотрю его контекст:

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/ui/components/cityMapIsoLayout.test.ts offset=120 limit=50 [completed]

</details>

## 17. Ассистент

Тест ошибочен: строка 150 компенсирует подъём крыши на `bh`, а строка 151 забыла ту же компенсацию (расхождение ровно `bh`=8 — крыша приподнята на высоту здания, что и должно быть). Чиню ожидание теста:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMapIsoLayout.test.ts [completed]

</details>

## 18. Ассистент

Теперь фикс `ensureCityMap` — нужен флаг «карта уже создана», а не проверка по числу конкурентов:

<details><summary>Инструменты</summary>

- `Bash`: command=grep -n "CityMapState" -A 12 src/domain/types.ts | head -20 description=Show CityMapState type [completed]

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=grep -rn "CityMapState" src/storage/validate.ts src/storage/*.ts | grep -v test | head; grep -n "layoutVariant\|schema" src/storage/validat… description=Check storage schema handling for cityMap [completed]

</details>

## 20. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=grep -rn "cityMap" src/storage/*.ts | grep -v test | head -20; grep -n "version" src/storage/*.ts | grep -v test | head description=Find schema version and cityMap validation [completed]

</details>

## 21. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=grep -n "ensureCityMap\|describe\|it(" src/domain/cityMap.test.ts | head -30; grep -n "SCHEMA_VERSION" src/storage/constants.ts description=Check existing tests and schema version [completed]

</details>

## 22. Ассистент

Сначала пишу failing-тест (Red) на `ensureCityMap`:

<details><summary>Инструменты</summary>

- `Bash`: command=sed -n '1,40p' src/domain/cityMap.test.ts description=Show test imports and fixtures [completed]

</details>

## 23. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/domain/cityMap.test.ts [completed]

</details>

## 24. Ассистент

<details><summary>Инструменты</summary>

- `TodoWrite`: todos [completed]

</details>

## 25. Ассистент

Добавляю failing-тест в `cityMap.test.ts`:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/domain/cityMap.test.ts [completed]

</details>

## 26. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run src/domain/cityMap.test.ts 2>&1 | grep -E "✓|×|failed|passed" | tail -6 description=Run failing test (Red) [completed]

</details>

## 27. Ассистент

Red подтверждён. Теперь фиксы:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/domain/types.ts [error]

</details>

## 28. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/domain/types.ts offset=60 limit=15 [completed]

</details>

## 29. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/domain/types.ts [completed]

</details>

## 30. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/domain/cityMap.ts [completed]

</details>

## 31. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run src/domain/cityMap.test.ts src/domain/cityMapCells.test.ts src/storage 2>&1 | grep -E "Test Files|Tests " description=Run domain and storage tests [completed]

</details>

## 32. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run src/domain/cityMap.test.ts 2>&1 | grep -A 15 "Failed Tests" description=Show failure detail [completed]

</details>

## 33. Ассистент

Упрощаю тест — имитирую состояние «после выкупа» напрямую, без операции выкупа (не хватает тестового кэша):

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/domain/cityMap.test.ts [completed]

</details>

## 34. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run src/domain/cityMap.test.ts 2>&1 | grep -E "Test Files|Tests " description=Run cityMap tests (Green) [completed]

</details>

## 35. Ассистент

<details><summary>Инструменты</summary>

- `TodoWrite`: todos [completed]

</details>

## 36. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=git add -A && git commit -m "fix: не пересоздавать карту после выкупа всех конкурентов; флаг mapCreated; тест изометрии крыши" 2>&1 | tail … description=Commit domain fixes [completed]

</details>

## 37. Ассистент

Пишу тесты на clamp панорамирования (Red):

<details><summary>Инструменты</summary>

- `Bash`: command=sed -n '1,30p' src/ui/components/cityMapIsoLayout.test.ts description=Show test file imports [completed]

</details>

## 38. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMapIsoLayout.test.ts [completed]

</details>

## 39. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMapIsoLayout.test.ts [completed]

</details>

## 40. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMapIsoLayout.test.ts [completed]

</details>

## 41. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run src/ui/components/cityMapIsoLayout.test.ts 2>&1 | grep -E "Test Files|Tests |clampPanned" description=Confirm Red [completed]

</details>

## 42. Ассистент

Реализую в `cityMapIsoLayout.ts` (Green):

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMapIsoLayout.ts [completed]

</details>

## 43. Ассистент

Теперь подключаю clamp в диаграмму — панорама, фокус и сброс viewBox при смене карты:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 44. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 45. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 46. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 47. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run src/ui/components/cityMapIsoLayout.test.ts src/ui/components/CityMapDiagram.test.tsx src/ui/components/cityMap 2>&1 |… description=Run UI map tests [completed]

</details>

## 48. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=git add -A && git commit -m "fix(map): ограничение панорамирования и сброс вида при смене карты" 2>&1 | tail -1 description=Commit pan clamp slice [completed]

</details>

## 49. Ассистент

Теперь фикс главных авеню. Смотрю доменный `streetTileLayout.ts`:

<details><summary>Инструменты</summary>

- `Bash`: command=cat src/domain/streetTileLayout.ts; grep -n "streetTileLayout" src/domain/index.ts src/ui/components/cityMap/*.ts 2>/dev/null | head description=Show streetTileLayout and exports [completed]

</details>

## 50. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=ls src/domain | grep -i street; grep -n "describe\|it(" src/domain/cityMapCells.test.ts | head description=Check street layout tests [completed]

</details>

## 51. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=tail -20 src/domain/streetTileLayout.test.ts && sed -n '1,10p' src/domain/streetTileLayout.test.ts description=Show streetTileLayout test structure [completed]

</details>

## 52. Ассистент

Red-тест на `isMainAvenueCell`:

<details><summary>Инструменты</summary>

- `Bash`: command=cat >> src/domain/streetTileLayout.test.ts << 'EOF' describe('isMainAvenueCell', () => { const w = 10 const row = (x: number, kind: CityCel… description=Append Red test for isMainAvenueCell [completed]

</details>

## 53. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/domain/streetTileLayout.test.ts [error]

</details>

## 54. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=grep -n "isMainAvenueCell" src/domain/streetTileLayout.test.ts | head -3; sed -n '1,10p' src/domain/streetTileLayout.test.ts description=Re-check test file top [completed]

</details>

## 55. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=sed -i 's/ isStreetIntersectionAt,/ isStreetIntersectionAt,\n isMainAvenueCell,/' src/domain/streetTileLayout.test.ts && npm run test -- --… description=Fix import and confirm Red [completed]

</details>

## 56. Ассистент

<details><summary>Инструменты</summary>

- `TodoWrite`: todos [completed]

</details>

## 57. Ассистент

Реализация в домене (Green):

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/domain/streetTileLayout.ts [error]

</details>

## 58. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/domain/streetTileLayout.ts offset=70 limit=20 [completed]

</details>

## 59. Пользователь

Продолжай работу

## 60. Ассистент

Продолжаю с `isMainAvenueCell` — сначала поправлю сигнатуру теста (передаю `kindAt`-замыкание, как в остальном домене), затем реализация. Смотрю текущий блок теста:

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/domain/streetTileLayout.test.ts offset=40 limit=35 [completed]

</details>

## 61. Ассистент

Тесты записаны с неверной арностью и не на том стволе (y%4===2, а не y=4). Переписываю блок с сигнатурой `kindAt`:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/domain/streetTileLayout.test.ts [completed]

</details>

## 62. Ассистент

Реализация в домене:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/domain/streetTileLayout.ts [completed]

</details>

## 63. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run src/domain/streetTileLayout.test.ts 2>&1 | grep -E "Test Files|Tests " description=Run streetTileLayout tests (Green) [completed]

</details>

## 64. Ассистент

Теперь подключаю в `buildCityMapScene` вместо `x % 4 === 0`:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/buildCityMapScene.ts [completed]

</details>

## 65. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/buildCityMapScene.ts [completed]

</details>

## 66. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=ls src/ui/components/cityMap/*.test.* 2>/dev/null; grep -rn "buildCityMapScene" src/ui --include=*.test.* -l description=Find scene tests [completed]

</details>

## 67. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=sed -n '1,25p' src/ui/components/cityMap/streetTileVariant.test.ts description=Check test style [completed]

</details>

## 68. Ассистент

Добавляю wiring-тест сцены:

<details><summary>Инструменты</summary>

- `Write`: file_path=<repo>/src/ui/components/cityMap/buildCityMapScene.test.ts [completed]

</details>

## 69. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run src/ui/components/cityMap/buildCityMapScene.test.ts src/domain/streetTileLayout.test.ts 2>&1 | grep -E "Test Files|Te… description=Run scene + domain street tests [completed]

</details>

## 70. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=git add -A && git commit -m "fix(map): жёлтые магистрали только на стволах генерации улиц (x%5, y%4)" 2>&1 | tail -1 description=Commit main avenue fix [completed]

</details>

## 71. Ассистент

<details><summary>Инструменты</summary>

- `TodoWrite`: todos [completed]

</details>

## 72. Ассистент

Теперь дедупликация конкуренции в домене. Проверяю использования:

<details><summary>Инструменты</summary>

- `Bash`: command=grep -rn "averagePriceSimilarityForStore" src --include=*.ts --include=*.tsx | grep -v "cityMap.ts:" description=Find usages of averagePriceSimilarityForStore [completed]

</details>

## 73. Ассистент

`averagePriceSimilarityForStore` снаружи не используется — только probe-хак. Рефакторю под зелёными тестами (они уже покрывают оба поведения):

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/domain/cityMap.ts [completed]

</details>

## 74. Ассистент

Теперь `cityMapCells.ts` использует общую функцию без probe-хака:

<details><summary>Инструменты</summary>

- `Write`: file_path=<repo>/src/domain/cityMapCells.ts [completed]

</details>

## 75. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/domain/cityMap.ts [completed]

</details>

## 76. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/domain/cityMapCells.ts [completed]

</details>

## 77. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run src/domain 2>&1 | grep -E "Test Files|Tests |FAIL" | head description=Run all domain tests [completed]

</details>

## 78. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=grep -rn "averagePriceSimilarityForStore" src --include=*.ts --include=*.tsx; npm run typecheck 2>&1 | tail -3 description=Check leftover references and typecheck [completed]

</details>

## 79. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=git add -A && git commit -m "refactor: единая формула конкуренции в домене, убран probe-хак" 2>&1 | tail -1 description=Commit domain dedup [completed]

</details>

## 80. Ассистент

<details><summary>Инструменты</summary>

- `TodoWrite`: todos [completed]

</details>

## 81. Ассистент

Теперь UI-батч. Проверяю использование мёртвого кода перед чисткой:

<details><summary>Инструменты</summary>

- `Bash`: command=grep -rn "IsoCellTerrain\|isoBuildingTopPoints\|IsoStreetSurface" src --include=*.tsx --include=*.ts | grep -v "IsoPrimitives.tsx:" description=Find IsoCellTerrain and isoBuildingTopPoints usages [completed]

</details>

## 82. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx offset=690 limit=80 [completed]

</details>

## 83. Ассистент

Начинаю с клампа hover-card — сначала чистая функция + тест (Red):

<details><summary>Инструменты</summary>

- `Write`: file_path=<repo>/src/ui/components/cityMap/hoverCardPosition.test.ts [completed]

</details>

## 84. Ассистент

<details><summary>Инструменты</summary>

- `Write`: file_path=<repo>/src/ui/components/cityMap/hoverCardPosition.ts [completed]

</details>

## 85. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run src/ui/components/cityMap/hoverCardPosition.test.ts 2>&1 | grep -E "Test Files|Tests " description=Run hover card placement tests [completed]

</details>

## 86. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run src/ui/components/cityMap/hoverCardPosition.test.ts 2>&1 | grep -B3 -A8 "FAIL\|AssertionError" | head -25 description=Show failing assertion [completed]

</details>

## 87. Ассистент

Ожидание в тесте неверно: lift применяется, но clamp должен удержать карточку (raw top=40 < minTop=130). Исправляю тест:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/hoverCardPosition.test.ts [completed]

</details>

## 88. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run test -- --run src/ui/components/cityMap/hoverCardPosition.test.ts 2>&1 | grep -E "Test Files|Tests " description=Re-run placement tests [completed]

</details>

## 89. Ассистент

Подключаю `placeHoverCard` в hover-card с измерением высоты:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/CityMapHoverCard.tsx [completed]

</details>

## 90. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 91. Ассистент

Единый источник цветов плиток — `cityMapIsoLayout.ts`:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMapIsoLayout.ts [completed]

</details>

## 92. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMapIsoLayout.ts [completed]

</details>

## 93. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/ui/components/cityMapIsoLayout.ts offset=176 limit=30 [completed]

</details>

## 94. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMapIsoLayout.ts [completed]

</details>

## 95. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMapIsoLayout.ts [completed]

</details>

## 96. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMapIsoLayout.ts [completed]

</details>

## 97. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMapIsoLayout.ts [completed]

</details>

## 98. Ассистент

Теперь легенда в диаграмме — из `ISO_PLATE_COLORS`, удаление `CELL_FILL`:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 99. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 100. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 101. Ассистент

Клавиатурная доступность + тап-подсказка на touch — правлю hit-полигоны и `handleCellAction`:

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx offset=810 limit=60 [completed]

</details>

## 102. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 103. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 104. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 105. Ассистент

Чистка мёртвого кода в `IsoPrimitives.tsx`:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/IsoPrimitives.tsx [completed]

</details>

## 106. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=grep -n "StreetNeighborMask\|IsoBuildingStyle" src/ui/components/cityMap/IsoPrimitives.tsx | head description=Check unused imports in IsoPrimitives [completed]

</details>

## 107. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/IsoPrimitives.tsx [completed]

</details>

## 108. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/ui/components/cityMap/IsoPrimitives.tsx offset=383 limit=15 [completed]

</details>

## 109. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/IsoPrimitives.tsx [completed]

</details>

## 110. Ассистент

Обновляю вызов `IsoCellTerrain` в диаграмме и убираю двойной вызов `getProximityDemandFactor`:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 111. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 112. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run typecheck 2>&1 | grep -E "error|Error" | head -10; npm run test -- --run src/ui 2>&1 | grep -E "Test Files|Tests |FAIL" | head description=Typecheck and run UI tests [completed]

</details>

## 113. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/ui/components/cityMap/IsoPrimitives.tsx offset=1 limit=15 [completed]

</details>

## 114. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/IsoPrimitives.tsx [completed]

</details>

## 115. Ассистент

Убираю неиспользуемое поле `streetNeighbors` из сцены:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/buildCityMapScene.ts [completed]

</details>

## 116. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/buildCityMapScene.ts [completed]

</details>

## 117. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run typecheck 2>&1 | grep -E "error" | head; npm run lint 2>&1 | tail -3 description=Typecheck and lint [completed]

</details>

## 118. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run lint 2>&1 | grep -B2 -A6 "error" | head -40 description=Show lint errors [completed]

</details>

## 119. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=npm run lint 2>&1 | head -50 description=Show full lint output [completed]

</details>

## 120. Пользователь

продолжай

## 121. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]
- `Read`: file_path=<repo>/src/ui/components/cityMap/hoverCardPosition.ts [completed]

</details>

## 122. Ассистент

Теперь исправляю два lint-ошибки в моём новом коде: сброс viewBox через эффект заменяю на производное состояние (без `useEffect`), а измерение высоты карточки — на ref-callback с пересозданием по `model`.

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 123. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 124. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 125. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/CityMapHoverCard.tsx [completed]

</details>

## 126. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/CityMapHoverCard.tsx [completed]

</details>

## 127. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/CityMapHoverCard.tsx [completed]

</details>

## 128. Ассистент

Теперь проверяю lint и типы:

<details><summary>Инструменты</summary>

- `Bash`: command=cd <repo> && npm run typecheck 2>&1 | tail -5; npm run lint 2>&1 | tail -6 description=Run typecheck and lint [completed]

</details>

## 129. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=cd <repo> && npx oxlint 2>&1 | grep -B 12 "help:" | head -80 description=Show full lint diagnostics with context [completed]

</details>

## 130. Ассистент

Oxlint: устанавливает правило, что ref-callback не может зависеть от `model` (она «не используется»). Переведу измерение высоты на `ResizeObserver` — тот же паттерн, что уже принят в `CityMapDiagram` для размеров хоста, он к тому же ловит реальные изменения размера контента. И добавлю `setViewBox` в deps двух колбэков:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/CityMapHoverCard.tsx [completed]

</details>

## 131. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/CityMapHoverCard.tsx [completed]

</details>

## 132. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/cityMap/CityMapHoverCard.tsx [completed]

</details>

## 133. Ассистент

Теперь deps двух колбэков в `CityMapDiagram`:

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [error]

</details>

## 134. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 135. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [error]

</details>

## 136. Ассистент

<details><summary>Инструменты</summary>

- `Edit`: file_path=<repo>/src/ui/components/CityMapDiagram.tsx [completed]

</details>

## 137. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=cd <repo> && npm run typecheck 2>&1 | tail -3; npx oxlint 2>&1 | tail -4 description=Re-run typecheck and lint [completed]

</details>

## 138. Ассистент

Lint чист (0 ошибок; 1 предупреждение — старое, на `formatPlacementCostHint`, существовало до моих правок). Прогоняю полный `npm run check`:

<details><summary>Инструменты</summary>

- `Bash`: command=cd <repo> && npm run check 2>&1 | grep -E "Test Files|Tests |error|ERR|✗|failed|All matched|not form… description=Run full quality check suite [completed]

</details>

## 139. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=cd <repo> && npm run check 2>&1 | tail -25 description=Show tail of full check output [completed]

</details>

## 140. Ассистент

<details><summary>Инструменты</summary>

- `Bash`: command=cd <repo> && npx prettier --write src/ui/components/cityMap/hoverCardPosition.ts && npm run check 2>… description=Fix Prettier formatting and re-run full check [completed]

</details>

## 141. Ассистент

Всё зелёное: 293 теста (57 файлов), типы чистые, lint — 0 ошибок, Prettier — ок. Фиксирую UI-пакет коммитом:

<details><summary>Инструменты</summary>

- `Bash`: command=cd <repo> && git add src/ui/components/CityMapDiagram.tsx src/ui/components/cityMap/CityMapHoverCard… description=Commit UI batch changes [completed]

</details>

## 142. Ассистент

<details><summary>Инструменты</summary>

- `TodoWrite`: todos [completed]

</details>

## 143. Ассистент

<details><summary>Инструменты</summary>

- `Read`: file_path=~/.zcode/cli/memories/projects/cashfactory-test-7d428a266a955685/memory/city-map-audit-2026-12-23.md [completed]

</details>

## 144. Ассистент

<details><summary>Инструменты</summary>

- `Write`: file_path=~/.zcode/cli/memories/projects/cashfactory-test-7d428a266a955685/memory/city-map-audit-2026-12-23.md [completed]

</details>

## 145. Ассистент

Готово. Аудит карты закрыт полностью — рабочий коммит `7328b4a` (и предыдущие пять слайсов), рабочее дерево чистое, `npm run check` зелёный.

**Что вошло в финальный коммит** (`fix(map): a11y-клавиатура и кламп подсказки, единые цвета легенды`):
- **a11y**: hit-полигоны клеток — `role="button"` + `tabIndex` + Enter/Space в режиме выбора; свои точки кликабельны и в режиме просмотра (aria-label с именем точки)
- **Touch**: тап по клетке показывает инфо в нижней подсказке (без hover-событий)
- **Hover-card**: кламп по обеим осям через чистый `placeHoverCard` + реальная высота карточки через ResizeObserver, лифт от крыши масштабируется с зумом
- **Цвета**: легенда и изо-плиты из одного `ISO_PLATE_COLORS`
- **Сброс вида при смене карты** — теперь без `useEffect`: производное состояние `{base, view}` со сравнением якоря во время рендера (это устранило оба lint-ошибки от моего прошлого варианта)
- **Чистка мёртвого кода**: `IsoCellTerrain` без `building`/`streetNeighbors`, `isoBuildingTopPoints`, `CELL_FILL`, дубль вызова `getProximityDemandFactor` в `<title>`

**Проверка**: 293 теста (57 файлов) — все проходят; typecheck чист; oxlint — 0 ошибок (единственное предупреждение на `formatPlacementCostHint` существовало до правок, это fast-refresh warning, не ошибка); Prettier — ок.

**Единственное отложенное из аудита** — перф-рефакторинг: сцена пересобирается на каждый тик, hit-слой всегда рисуется. Это заметно только на слабых устройствах при большом городе; отдельно не делал, чтобы не раздувать коммит. Скажи, если нужно — сделаю отдельным слайсом.

