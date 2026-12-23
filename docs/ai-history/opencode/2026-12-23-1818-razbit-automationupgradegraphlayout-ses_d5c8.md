# OpenCode: Разбить automationUpgradeGraphLayout

- Дата: 2026-12-23 18:18 (локальное время)
- Сессия: `ses_d5c84ec6fffeMCeuNBBBf2Rm9F`
- Родительская сессия: `ses_d5cb863c4ffegmSWwrVIK08cae`
- Источник: `~/.local/share/opencode/opencode.db`

> Текст пользователя и ответы ассистента приведены; вызовы инструментов
> сокращены. Reasoning модели и результаты инструментов не включены.

## 1. Пользователь

You are a subagent spawned by another session.
Ты работаешь в репозитории <repo> (TypeScript strict, React 19, Vite, Vitest). Прочитай AGENTS.md и docs/plans/03-backlog-после-аудита.md (P3 «Разрезать крупные файлы», первый пункт).

Это ПАРАЛЛЕЛЬНАЯ ВОЛНА: другие агенты одновременно правят другие файлы.

ЖЁСТКИЕ ОГРАНИЧЕНИЯ
- Твоя зона: src/ui/components/automationUpgradeGraphLayout.ts, его тест src/ui/components/automationUpgradeGraphLayout.test.ts и НОВЫЕ файлы, которые ты создашь в src/ui/components/automationGraph/.
- НЕ трогай AutomationUpgradeTree.tsx, AutomationScreen.tsx, другие компоненты, package.json, конфиги.
- НЕ запускай git, `npm run check`, `npm run build`, `npm install`.
- Точечный тест: `npx vitest run src/ui/components/automationUpgradeGraphLayout.test.ts`.
- Если для сплита нужен файл вне зоны — не правь, опиши в отчёте.

ЗАДАЧА
Разбей 1443-строчный automationUpgradeGraphLayout.ts на небольшие модули по ответственности (например геометрия/раскладка узлов, построение рёбер, константы, типы). Публичный API сохрани: automationUpgradeGraphLayout.ts остаётся barrel-файлом с теми же экспортами, чтобы остальной код не менялся. Поведение не меняй: все существующие тесты должны пройти без правок ожиданий (можно поправить только импорты, если это реально нужно). Не добавляй новых фич.

ПРОВЕРКА
npx prettier --write по своим файлам; npx vitest run src/ui/components/automationUpgradeGraphLayout.test.ts. Полный check сделает оркестратор.

ОТЧЁТ: структура новых модулей, число строк до/после, тест и результат, предложенное сообщение коммита.

## 2. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/docs/plans/03-backlog-после-аудита.md [completed]
- `read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts [completed]
- `read`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.test.ts [completed]

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=automationUpgradeGraphLayout [completed]
- `shell`: command=ls src/ui/components/ && wc -l src/ui/components/automationUpgradeGraphLayout.ts src/ui/components/automationUpgradeGraphLayout.test.ts && … workdir=<repo> [completed]

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/components/AutomationUpgradeTree.tsx limit=60 [completed]
- `shell`: command=cat tsconfig.app.json && cat package.json | head -60 && ls src/ui/components/cityMap/ workdir=<repo> [completed]

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/components/automationGraph/constants.ts [completed]
- `write`: path=<repo>/src/ui/components/automationGraph/types.ts [completed]
- `write`: path=<repo>/src/ui/components/automationGraph/adjacency.ts [completed]
- `write`: path=<repo>/src/ui/components/automationGraph/ordering.ts [completed]

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/components/automationGraph/geometry.ts [completed]
- `write`: path=<repo>/src/ui/components/automationGraph/path.ts [completed]
- `write`: path=<repo>/src/ui/components/automationGraph/routeScoring.ts [completed]
- `write`: path=<repo>/src/ui/components/automationGraph/channelRouting.ts [completed]

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/components/automationGraph/overlapSeparation.ts [completed]
- `write`: path=<repo>/src/ui/components/automationGraph/edgeRouting.ts [completed]
- `write`: path=<repo>/src/ui/components/automationGraph/layoutGraph.ts [completed]
- `write`: path=<repo>/src/ui/components/automationGraph/legacyEdgePath.ts [completed]

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/components/automationUpgradeGraphLayout.ts [completed]
- `edit`: path=<repo>/src/ui/components/automationGraph/channelRouting.ts [completed]

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write "src/ui/components/automationGraph/*.ts" src/ui/components/automationUpgradeGraphLayout.ts workdir=<repo> [completed]

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/ui/components/automationUpgradeGraphLayout.test.ts workdir=<repo> [completed]

</details>

## 11. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx tsc -p tsconfig.app.json --noEmit --pretty false 2>&1 | grep -E "automationGraph|automationUpgradeGraphLayout" || true workdir=<repo> [completed]
- `shell`: command=wc -l src/ui/components/automationUpgradeGraphLayout.ts src/ui/components/automationGraph/*.ts workdir=<repo> [completed]

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx oxlint src/ui/components/automationGraph src/ui/components/automationUpgradeGraphLayout.ts workdir=<repo> [completed]

</details>

## 13. Ассистент

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/components/automationGraph/overlapSeparation.ts [completed]
- `edit`: path=<repo>/src/ui/components/automationGraph/overlapSeparation.ts [completed]

</details>

## 14. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/ui/components/automationGraph/overlapSeparation.ts workdir=<repo> [completed]

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/ui/components/automationUpgradeGraphLayout.test.ts workdir=<repo> [completed]
- `shell`: command=npx tsc -p tsconfig.app.json --noEmit --pretty false 2>&1 | grep -E "automationGraph|automationUpgradeGraphLayout" || true workdir=<repo> [completed]

</details>

## 16. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/.cursor/rules/git-commits.mdc [completed]

</details>

## 17. Ассистент

Готово: сплит выполнен, публичный API сохранён barrel-файлом.

## Структура модулей

`automationUpgradeGraphLayout.ts` → barrel (20 строк) поверх нового каталога `src/ui/components/automationGraph/`:

| Файл | Ответственность | Строк |
| --- | --- | ---: |
| `constants.ts` | константы раскладки (ширины, отступы, pitch, corridor, stub) | 21 |
| `types.ts` | публичные типы графа + внутренние (`PathPoint`, `OrthoSeg`, `RoutePlan`, `TrunkReservation`) | 54 |
| `adjacency.ts` | каталог покупаемых улучшений, зависимости, слои, `buildAdjacency` | 68 |
| `ordering.ts` | минимизация пересечений порядка узлов (barycenter, swaps, exact search) | 220 |
| `geometry.ts` | пересечения отрезков с карточками, `clamp`, желоба (`buildGutterChannels`) | 74 |
| `path.ts` | операции над ортогональными путями (`simplify`, `segmentsOfPoints`, длины) | 103 |
| `routeScoring.ts` | метрики и штрафы маршрутов, `trunkSpan`, `routeInterval` | 138 |
| `channelRouting.ts` | построение пути по каналу, учёт занятых горизонталей, ранжирование каналов, вход в порт | 227 |
| `edgeRouting.ts` | выбор маршрутов рёбер, уточнение, публичный `buildUpgradeEdgePaths` | 243 |
| `overlapSeparation.ts` | постобработка: разведение параллельных участков, устранение «лесенок» | 198 |
| `layoutGraph.ts` | раскладка узлов по слоям/рядам, порты, публичный `layoutPurchasableUnlockGraph` | 173 |
| `legacyEdgePath.ts` | устаревший `edgePathD` | 21 |

Самый крупный модуль теперь 243 строки вместо 1443.

## Строк до/после

- До: `automationUpgradeGraphLayout.ts` — **1443**
- После: barrel **20** + модули **1540** (суммарно больше из-за импортов/экспортов в каждом модуле; логика перенесена без изменений)

## Проверка

- `npx prettier --write` по своим файлам — применён.
- `npx vitest run src/ui/components/automationUpgradeGraphLayout.test.ts` — **1 файл, 16 тестов, все passed** (тест не менялся).
- Дополнительно: `tsc -p tsconfig.app.json --noEmit` — ошибок по `automationGraph/*` и barrel нет; `oxlint` по своим файлам — чисто.

## Предлагаемое сообщение коммита

```
refactor: разбить раскладку графа улучшений автоматизации на модули
```

Ничего вне зоны не изменено; блокеров нет.

