# OpenCode: Разбить cityLayout

- Дата: 2026-12-23 18:18 (локальное время)
- Сессия: `ses_d5c84ec6effeefWbQMa2x1DXhO`
- Родительская сессия: `ses_d5cb863c4ffegmSWwrVIK08cae`
- Источник: `~/.local/share/opencode/opencode.db`

> Текст пользователя и ответы ассистента приведены; вызовы инструментов
> сокращены. Reasoning модели и результаты инструментов не включены.

## 1. Пользователь

You are a subagent spawned by another session.
Ты работаешь в репозитории <repo> (TypeScript strict, React 19, Vite, Vitest). Прочитай AGENTS.md и docs/plans/03-backlog-после-аудита.md (P3 «Разрезать крупные файлы», cityLayout).

Это ПАРАЛЛЕЛЬНАЯ ВОЛНА: другие агенты одновременно правят другие файлы.

ЖЁСТКИЕ ОГРАНИЧЕНИЯ
- Твоя зона: src/domain/cityLayout.ts, src/domain/cityLayout.test.ts, src/domain/cityLayoutVariants.test.ts и НОВЫЕ файлы в src/domain/cityLayout/.
- НЕ трогай cityMap.ts, streetTileLayout.ts, типы, UI, package.json.
- НЕ запускай git, `npm run check`, `npm run build`, `npm install`.
- Точечные тесты: `npx vitest run src/domain/cityLayout.test.ts src/domain/cityLayoutVariants.test.ts`.
- Если нужен файл вне зоны — опиши в отчёте.

ЗАДАЧА
Разбей 822-строчный cityLayout.ts на небольшие модули по ответственности (генерация улиц, районов, зданий, константы и т.п.). Публичный API сохрани: cityLayout.ts остаётся barrel-файлом с теми же экспортами. Поведение не меняй: все существующие тесты должны пройти без изменения ожиданий (импорты в тестах можно не менять). Детерминированность генерации по seed сохрани.

ПРОВЕРКА
npx prettier --write по своим файлам; точечные тесты выше. Полный check сделает оркестратор.

ОТЧЁТ: структура модулей, строки до/после, тесты и результат, предложенное сообщение коммита.

## 2. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/cityLayout.ts [completed]
- `read`: path=<repo>/docs/plans/03-backlog-после-аудита.md [completed]

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/domain/cityLayout.test.ts [completed]
- `read`: path=<repo>/src/domain/cityLayoutVariants.test.ts [completed]

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=from ['"].*cityLayout['"] [completed]
- `grep`: path=<repo>/src pattern=from ['"]\./cityLayout/ [completed]

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=grep -n -B2 -A8 "from './cityLayout'" src/domain/cityMap.ts src/domain/cityMapCells.ts workdir=<repo> [completed]
- `shell`: command=ls src/domain/ && grep -rn "ensureCityLayout\|pickMaximinPositions\|CityLayout\b" src --include=*.ts --include=*.tsx | grep -v "src/domain/… workdir=<repo> [completed]

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=sed -n 1,12p src/domain/cityMap.ts; grep -rn "CityLayoutVariant\b" src --include=*.ts --include=*.tsx | grep -v cityLayout | head; grep -rn… workdir=<repo> [completed]
- `shell`: command=grep -rln "cityLayout" src docs --include=*.ts --include=*.tsx --include=*.md | sort workdir=<repo> [completed]

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=grep -n -B3 -A3 "cityLayout" src/domain/streetTileLayout.ts src/ui/components/CityMapDiagram.tsx workdir=<repo> [completed]
- `shell`: command=cat src/domain/index.ts | sed -n 1,60p; cat tsconfig.app.json 2>/dev/null || cat tsconfig.json workdir=<repo> [completed]

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=grep -rn "POPULATION_FACTOR\|VARIANT_LABELS\|DISTRICT_ZONE_LABELS\|STREET_STEP\|cellNoise\|snapEven\|latticeLines\|sampleTerrain\|buildDist… workdir=<repo> [completed]

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=sed -n 14,35p src/domain/cityMap.ts workdir=<repo> [completed]

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=grep -n -A10 "interface CityDistrict\|type CityDistrictZone\|interface CityMapState\|type CityCellKind" src/domain/types.ts workdir=<repo> [completed]

</details>

## 11. Ассистент

Теперь разбиваю файл на модули. Создаю `src/domain/cityLayout/`.

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/domain/cityLayout/constants.ts [completed]
- `write`: path=<repo>/src/domain/cityLayout/variant.ts [completed]
- `write`: path=<repo>/src/domain/cityLayout/noise.ts [completed]
- `write`: path=<repo>/src/domain/cityLayout/positions.ts [completed]
- `write`: path=<repo>/src/domain/cityLayout/terrain.ts [completed]
- `write`: path=<repo>/src/domain/cityLayout/districts.ts [completed]

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/domain/cityLayout/streets.ts [completed]
- `write`: path=<repo>/src/domain/cityLayout/buildings.ts [completed]
- `write`: path=<repo>/src/domain/cityLayout/generate.ts [completed]
- `write`: path=<repo>/src/domain/cityLayout/queries.ts [completed]
- `write`: path=<repo>/src/domain/cityLayout/stall.ts [completed]
- `write`: path=<repo>/src/domain/cityLayout/labels.ts [completed]
- `write`: path=<repo>/src/domain/cityLayout/ensure.ts [completed]

</details>

## 13. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/domain/cityLayout.ts [completed]

</details>

## 14. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/domain/cityLayout.ts src/domain/cityLayout/ workdir=<repo> [completed]

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/domain/cityLayout.test.ts src/domain/cityLayoutVariants.test.ts workdir=<repo> [completed]

</details>

## 16. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/domain/cityMap.test.ts src/domain/cityMapCells.test.ts src/domain/stages.test.ts workdir=<repo> [completed]

</details>

## 17. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=wc -l src/domain/cityLayout.ts src/domain/cityLayout/*.ts | sort -n workdir=<repo> [completed]

</details>

## 18. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=grep -n '"lint"\|"format' package.json workdir=<repo> [completed]

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx oxlint src/domain/cityLayout.ts src/domain/cityLayout workdir=<repo> [completed]

</details>

## 20. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -E "cityLayout" || echo "no cityLayout type errors" workdir=<repo> [completed]

</details>

## 21. Ассистент

Готово. Разбивка выполнена, поведение не менялось — код перенесён дословно.

## Структура модулей

`src/domain/cityLayout.ts` (822 строки) → barrel на 32 строки + `src/domain/cityLayout/`:

| Модуль | Ответственность | Строк |
| --- | --- | --- |
| `constants.ts` | метки ячеек, population-факторы, варианты, тюнинг генерации | 57 |
| `variant.ts` | метка варианта, выбор варианта по seed | 11 |
| `noise.ts` | детерминированный `cellNoise` | 6 |
| `positions.ts` | `mapDistanceBetween`, maximin-подбор позиций | 53 |
| `terrain.ts` | `sampleTerrain` — форма острова по варианту | 44 |
| `districts.ts` | якоря районов, Voronoi-владение, эрозия границ | 93 |
| `streets.ts` | дорожная сетка, латтис-линии, связывание компонент | 189 |
| `buildings.ts` | классификация ячеек, торговые слоты, соседство с улицей | 39 |
| `generate.ts` | `CityLayout`, `buildCityLayout`, `buildDefaultCityCells` | 87 |
| `queries.ts` | `getCityCellKind`, `getPopulationDemandFactor`, `listCellsOfKind`, конкуренты, соседи | 68 |
| `stall` .ts | `pickDefaultStallPosition` и его эвристики | 51 |
| `labels.ts` | подписи районов, кластеры | 97 |
| `ensure.ts` | `ensureCityLayout`, `farthestCommercialFrom` | 57 |

Barrel реэкспортирует ровно прежний публичный API (19 экспортов, включая типы `CityCellKind`, `CityLayout`, `CityDistrictLabel`). Циклов импортов нет: `constants → types`, `generate → districts/streets/terrain/buildings/positions`, `ensure → generate/queries`.

## Строки

- До: **822** в одном файле.
- После: **884** суммарно, из них barrel **32**, крупнейший модуль `streets.ts` — **189** (вместо 822 монолита).

## Проверки

- `npx prettier --write` по своим файлам — все отформатированы.
- `npx vitest run src/domain/cityLayout.test.ts src/domain/cityLayoutVariants.test.ts` → **2 файла, 17 тестов, все passed**.
- Дополнительно потребители barrel: `cityMap.test.ts`, `cityMapCells.test.ts`, `stages.test.ts` → **3 файла, 29 тестов, passed**.
- `npx oxlint src/domain/cityLayout.ts src/domain/cityLayout` → без замечаний.
- `tsc --noEmit` → ошибок в файлах cityLayout нет.

## Предлагаемое сообщение коммита

```
refactor(domain): split cityLayout into focused modules

Break the 822-line cityLayout.ts into a barrel plus small modules
under cityLayout/: constants, variant, noise, positions, terrain,
districts, streets, buildings, generate, queries, stall, labels,
ensure. Public API and seeded generation are unchanged.
```

