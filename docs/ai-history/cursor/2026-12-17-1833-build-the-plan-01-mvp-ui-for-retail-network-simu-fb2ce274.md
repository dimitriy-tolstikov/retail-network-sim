# Cursor: Build the Plan 01 MVP UI for Retail Network Simulator at <repo>. Follow AGENTS.md + TDD. Stack: React 19, Ant Design, Vite. Import via `@/`. ## Context — domain/storage already ready Domain exports from `@/domain` (see src/domain/index.ts): - createInitialState, applySupply, applySale, applyWithdraw - computePeriodTotals, reconcileStoreCash, reconcileOwnerCash - setAutomationRule, runAutomation - simulateDays, getDailyDemand, resetAdaptation, updateAdaptationAfterSales - evaluateStageProgress, upgradeStage, getStageLabel, formatMoney - DomainError, types Storage from `@/storage`: - saveState, loadState, clearState, exportStateJson, importStateJson - STORAGE_KEY, STORAGE_SCHEMA_VERSION Existing UI: single SimulatorPage with supply/sale only for first product. App wraps with Ant Design ConfigProvider. Test helpers: src/test/render.tsx (`renderUi`), fixtures, form.ts (`setQuantity`). ## Goal Operational simulator (NOT a game tycoon). Top nav + 7 screens. Wire all domain ops + persist. ### Screens (Segmented or Tabs in a fixed top bar under header) 1. **Обзор** — KPI: stage, day, store cash, owner cash, stock alerts; short stage diagram; quick actions (supply/sale/withdraw links or buttons, simulate N days) 2. **Схема** — CSS/SVG light diagram by stage: - stall: 1 register + 1 warehouse + product list - shop: 2 registers + 1 warehouse - network: ≥2 store nodes with cash/stock summary 3. **Операции** — product select, qty, supply/sale/withdraw; stock table; operations table with type, store, product, qty, money impact columns; search/filter (name/type/store); pagination if many rows 4. **Итоги** — period totals (revenue, supply costs, withdrawn); reconcile store + owner with ok/fail message; explain expenses = purchases 5. **Автоматизация** — edit default rule (product, minStock, orderQty, enabled); button to run automation once; show automation ops from history 6. **Адаптация** — show baselineDemand + multipliers per SKU; reset button 7. **Этапы** — evaluateStageProgress checklist (met/unmet), canUpgrade button calling upgradeStage, explain what unlocks ### State management - Lift state to a thin hook `useSimulationState` in src/app/ or src/ui/hooks/: - loadState() on mount or createInitialState() - saveState on every successful change (useEffect) - runDomainAction pattern with DomainError → message - export/download JSON + import file + reset state (clearState + initial) - Pass state + setters into screens OR keep a shell `SimulatorShell` with nav + active screen. ### Refactor - Replace/split SimulatorPage into shell + screen components under src/ui/screens/ and src/ui/components/. - Keep App.tsx as composition root; may add persist controls in header (Export / Import / Reset). - Update App.test.tsx and SimulatorPage.test.tsx (or new screen tests) so suite stays green. Key UI tests: nav switches screens; supply still works; withdraw moves owner cash; at least one screen smoke test. ### UX - Russian labels - Clear domain errors via Alert - Responsive: Segmented scrollable on narrow screens - Money via formatMoney - Default store = stores[0]; on network allow store Select where relevant ### Constraints - TDD: write/update failing tests first for nav + withdraw + persist smoke where practical - Do not break domain/storage APIs - Do not add backend/redux - Run `npm run test` and `npm run typecheck` before done; fix failures - Minimal README update: document localStorage key, import/export, adaptation reset, stage thresholds briefly — edit README.md - Do not commit; do not add screenshot binary files unless trivial ## Return Structure of UI files, how to use each screen, test results, README changes.

- Дата: 2026-12-17 18:33 (локальное время)
- Сессия: `fb2ce274-5a2b-4843-b56c-bb7f01df2297`
- Родительская сессия: `23f39203-1cf9-4830-8966-e10898063873`
- Источник: `~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/23f39203-1cf9-4830-8966-e10898063873/subagents/fb2ce274-5a2b-4843-b56c-bb7f01df2297.jsonl`

> Текст пользователя и ответы ассистента приведены полностью; вызовы инструментов
> сокращены до имени и ключевых аргументов. Результаты инструментов не включены.

## 1. Пользователь

Build the Plan 01 MVP UI for Retail Network Simulator at <repo>.

Follow AGENTS.md + TDD. Stack: React 19, Ant Design, Vite. Import via `@/`.

## Context — domain/storage already ready

Domain exports from `@/domain` (see src/domain/index.ts):
- createInitialState, applySupply, applySale, applyWithdraw
- computePeriodTotals, reconcileStoreCash, reconcileOwnerCash
- setAutomationRule, runAutomation
- simulateDays, getDailyDemand, resetAdaptation, updateAdaptationAfterSales
- evaluateStageProgress, upgradeStage, getStageLabel, formatMoney
- DomainError, types

Storage from `@/storage`:
- saveState, loadState, clearState, exportStateJson, importStateJson
- STORAGE_KEY, STORAGE_SCHEMA_VERSION

Existing UI: single SimulatorPage with supply/sale only for first product. App wraps with Ant Design ConfigProvider.

Test helpers: src/test/render.tsx (`renderUi`), fixtures, form.ts (`setQuantity`).

## Goal
Operational simulator (NOT a game tycoon). Top nav + 7 screens. Wire all domain ops + persist.

### Screens (Segmented or Tabs in a fixed top bar under header)
1. **Обзор** — KPI: stage, day, store cash, owner cash, stock alerts; short stage diagram; quick actions (supply/sale/withdraw links or buttons, simulate N days)
2. **Схема** — CSS/SVG light diagram by stage:
   - stall: 1 register + 1 warehouse + product list
   - shop: 2 registers + 1 warehouse
   - network: ≥2 store nodes with cash/stock summary
3. **Операции** — product select, qty, supply/sale/withdraw; stock table; operations table with type, store, product, qty, money impact columns; search/filter (name/type/store); pagination if many rows
4. **Итоги** — period totals (revenue, supply costs, withdrawn); reconcile store + owner with ok/fail message; explain expenses = purchases
5. **Автоматизация** — edit default rule (product, minStock, orderQty, enabled); button to run automation once; show automation ops from history
6. **Адаптация** — show baselineDemand + multipliers per SKU; reset button
7. **Этапы** — evaluateStageProgress checklist (met/unmet), canUpgrade button calling upgradeStage, explain what unlocks

### State management
- Lift state to a thin hook `useSimulationState` in src/app/ or src/ui/hooks/:
  - loadState() on mount or createInitialState()
  - saveState on every successful change (useEffect)
  - runDomainAction pattern with DomainError → message
  - export/download JSON + import file + reset state (clearState + initial)
- Pass state + setters into screens OR keep a shell `SimulatorShell` with nav + active screen.

### Refactor
- Replace/split SimulatorPage into shell + screen components under src/ui/screens/ and src/ui/components/.
- Keep App.tsx as composition root; may add persist controls in header (Export / Import / Reset).
- Update App.test.tsx and SimulatorPage.test.tsx (or new screen tests) so suite stays green. Key UI tests: nav switches screens; supply still works; withdraw moves owner cash; at least one screen smoke test.

### UX
- Russian labels
- Clear domain errors via Alert
- Responsive: Segmented scrollable on narrow screens
- Money via formatMoney
- Default store = stores[0]; on network allow store Select where relevant

### Constraints
- TDD: write/update failing tests first for nav + withdraw + persist smoke where practical
- Do not break domain/storage APIs
- Do not add backend/redux
- Run `npm run test` and `npm run typecheck` before done; fix failures
- Minimal README update: document localStorage key, import/export, adaptation reset, stage thresholds briefly — edit README.md
- Do not commit; do not add screenshot binary files unless trivial

## Return
Structure of UI files, how to use each screen, test results, README changes.

## 2. Ассистент

I'll start by surveying the existing domain, storage, and UI so we can build the Plan 01 screens on top of what's already there via TDD.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `GetDynamicTools`: namespace, toolName
- `Glob`: glob_pattern=src/**/*.{ts,tsx} target_directory=<repo>
- `Read`: path=<repo>/src/domain/index.ts
- `Read`: path=<repo>/README.md

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `CallDynamicTool`: namespace, toolName, arguments
- `Read`: path=<repo>/src/ui/SimulatorPage.tsx
- `Read`: path=<repo>/src/ui/SimulatorPage.test.tsx
- `Read`: path=<repo>/src/app/App.tsx
- `Read`: path=<repo>/src/app/App.test.tsx
- `Read`: path=<repo>/src/domain/types.ts
- `Read`: path=<repo>/src/storage/index.ts
- `Read`: path=<repo>/src/test/fixtures.ts
- `Read`: path=<repo>/src/test/render.tsx
- `Read`: path=<repo>/src/test/form.ts

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/operations.ts
- `Read`: path=<repo>/src/domain/totals.ts
- `Read`: path=<repo>/src/domain/automation.ts
- `Read`: path=<repo>/src/domain/stages.ts
- `Read`: path=<repo>/src/domain/demand.ts
- `Read`: path=<repo>/src/domain/simulate.ts
- `Read`: path=<repo>/src/domain/initialState.ts
- `Read`: path=<repo>/src/storage/persistence.ts
- `Read`: path=<repo>/src/storage/constants.ts
- `Read`: path=<repo>/src/domain/stageLabels.ts
- `Read`: path=<repo>/src/domain/money.ts
- `Glob`: glob_pattern=docs/assignment/**/* target_directory=<repo>
- `Read`: path=<repo>/package.json

</details>

## 5. Ассистент

I have enough context on the domain APIs. Next I'll write the failing UI tests, then implement the shell and screens.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `Read`: path=<repo>/src/test/providers.tsx
- `Read`: path=<repo>/tsconfig.json
- `Grep`: path=<repo>/src pattern=from 'antd'|Segmented|Tabs glob=*.{ts,tsx}

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/ui/SimulatorShell.test.tsx
- `Write`: path=<repo>/src/app/useSimulationState.test.ts
- `Write`: path=<repo>/src/ui/SimulatorPage.test.tsx
- `Write`: path=<repo>/src/app/App.test.tsx

</details>

## 7. Ассистент

Confirming the new tests fail, then implementing the shell, hook, and screens.

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test -- src/ui/SimulatorShell.test.tsx src/app/useSimulationState.test.ts 2>&1 | tail -40 description=Run new failing UI tests
- `UpdateCurrentStep`: current_step

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/app/useSimulationState.ts
- `Write`: path=<repo>/src/ui/constants.ts
- `Write`: path=<repo>/src/ui/components/StatusBar.tsx
- `Write`: path=<repo>/src/ui/components/PersistControls.tsx
- `Write`: path=<repo>/src/ui/components/StageSchemeDiagram.tsx

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/components/StageSchemeDiagram.tsx
- `StrReplace`: path=<repo>/src/ui/components/StageSchemeDiagram.tsx
- `Write`: path=<repo>/src/ui/screens/types.ts
- `Write`: path=<repo>/src/ui/screens/OverviewScreen.tsx
- `Write`: path=<repo>/src/ui/screens/SchemeScreen.tsx
- `Write`: path=<repo>/src/ui/screens/OperationsScreen.tsx

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/ui/screens/TotalsScreen.tsx
- `Write`: path=<repo>/src/ui/screens/AutomationScreen.tsx
- `Write`: path=<repo>/src/ui/screens/AdaptationScreen.tsx
- `Write`: path=<repo>/src/ui/screens/StagesScreen.tsx
- `Write`: path=<repo>/src/ui/SimulatorShell.tsx
- `Write`: path=<repo>/src/ui/SimulatorPage.tsx
- `Write`: path=<repo>/src/app/App.tsx

</details>

## 11. Ассистент

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `StrReplace`: path=<repo>/src/ui/components/PersistControls.tsx
- `StrReplace`: path=<repo>/src/ui/components/StageSchemeDiagram.tsx
- `StrReplace`: path=<repo>/src/ui/screens/AutomationScreen.tsx
- `Write`: path=<repo>/README.md

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test 2>&1 description=Run full test suite
- `Shell`: command=npm run typecheck 2>&1 description=Run TypeScript typecheck

</details>

## 13. Ассистент

Segmented's hidden radios block clicks in jsdom — switching the nav to Tabs for reliable interaction and a11y.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `StrReplace`: path=<repo>/src/ui/SimulatorShell.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorShell.tsx

</details>

## 14. Ассистент

I'll put each screen into the Tabs items so navigation and content stay in sync.

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/ui/SimulatorShell.tsx
- `Write`: path=<repo>/src/ui/SimulatorShell.test.tsx
- `Write`: path=<repo>/src/ui/SimulatorPage.test.tsx
- `Write`: path=<repo>/src/app/App.test.tsx
- `StrReplace`: path=<repo>/README.md

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test 2>&1 description=Re-run full test suite

</details>

## 16. Ассистент

<details><summary>Инструменты</summary>

- `GetDynamicTools`: namespace, toolName

</details>

## 17. Ассистент

<details><summary>Инструменты</summary>

- `CallDynamicTool`: namespace, toolName, arguments

</details>

## 18. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/terminals/69791.txt offset=-120

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/terminals/69791.txt pattern=FAIL |× |Expected|Unable to|TestingLibrary|timeout|Unable
- `Read`: path=~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/terminals/69791.txt offset=1 limit=150

</details>

## 20. Ассистент

Tabs and InputNumber addons are slow/flaky under jsdom — switching to a button tablist and simplifying the form controls.

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/ui/components/ScreenNav.tsx
- `Write`: path=<repo>/src/ui/SimulatorShell.tsx
- `StrReplace`: path=<repo>/src/ui/screens/OperationsScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/AutomationScreen.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorShell.test.tsx
- `StrReplace`: path=<repo>/README.md

</details>

## 21. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test -- src/ui/SimulatorShell.test.tsx src/ui/SimulatorPage.test.tsx src/app/App.test.tsx src/app/useSimulationState.test.ts 2>&1 description=Run UI and hook tests

</details>

## 22. Ассистент

Ant Design `Select` is hanging under jsdom — replacing it with native `<select>` and fixing the scheme label text.

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/components/StageSchemeDiagram.tsx
- `Write`: path=<repo>/src/ui/screens/OperationsScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/AutomationScreen.tsx
- `StrReplace`: path=<repo>/src/ui/screens/AutomationScreen.tsx

</details>

## 23. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/SimulatorShell.test.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorShell.test.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorShell.test.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorPage.test.tsx

</details>

## 24. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/screens/OverviewScreen.tsx
- `Shell`: command=npm run test -- src/ui/SimulatorShell.test.tsx src/ui/SimulatorPage.test.tsx src/app/App.test.tsx src/app/useSimulationState.test.ts 2>&1 description=Re-run UI tests with longer timeouts

</details>

## 25. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/SimulatorShell.test.tsx
- `Shell`: command=npm run test 2>&1 && npm run typecheck 2>&1 description=Run full tests and typecheck

</details>

## 26. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run lint 2>&1 description=Run oxlint on src
- `CallDynamicTool`: namespace, toolName, arguments

</details>

## 27. Ассистент

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step, final_summary, completed_subtitle

</details>

## 28. Ассистент

Plan 01 MVP UI is ready. Domain/storage APIs unchanged; no commit.

### UI structure

```
src/app/
  App.tsx                 — ConfigProvider + Layout + SimulatorShell
  useSimulationState.ts   — load/save, runDomainAction, export/import/reset

src/ui/
  SimulatorShell.tsx      — status bar, persist controls, nav, screens
  SimulatorPage.tsx       — thin wrapper → SimulatorShell
  constants.ts            — screen keys, op labels, op ids
  components/
    StatusBar.tsx         — stage / day / store cash / owner cash
    PersistControls.tsx   — Export / Import / Reset
    ScreenNav.tsx         — scrollable tab buttons
    StageSchemeDiagram.tsx
  screens/
    OverviewScreen.tsx
    SchemeScreen.tsx
    OperationsScreen.tsx
    TotalsScreen.tsx
    AutomationScreen.tsx
    AdaptationScreen.tsx
    StagesScreen.tsx
```

### Screens

| Screen | Use |
| --- | --- |
| **Обзор** | KPI bar, low-stock alerts, stage diagram, jump to ops, simulate N days |
| **Схема** | Stall/shop/network SVG diagram |
| **Операции** | Product (and store on network) select, supply/sale/withdraw, stock + filterable ops history |
| **Итоги** | Period totals + store/owner cash reconcile (ok/fail) |
| **Автоматизация** | Edit default rule, run once, automation history |
| **Адаптация** | Baseline + multipliers per SKU, reset |
| **Этапы** | Requirement checklist (OR), upgrade button, unlock notes |

State: `loadState()` or `createInitialState()` on mount → `saveState` after every successful change. Domain errors surface as a closable `Alert`.

### Tests

- **70/70 passed** (`npm run test`)
- **typecheck** and **lint** clean

Coverage: nav switching, supply, withdraw → owner cash, localStorage persist, scheme smoke, App persist controls.

### README

Added: screen table; `retail-network-sim:state` / schema v1; export/import/reset; adaptation reset; stage OR-thresholds (stall→shop / shop→network).

